using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using Microsoft.Extensions.Logging.Abstractions;

namespace Conundrum.Server.Tests.Unit
{
    public class EnigmaKeysHandlerTests
    {
        private const string UserA = "user-a";
        private const string UserB = "user-b";
        private static readonly DateTimeOffset Now = new(2026, 12, 2, 15, 30, 0, TimeSpan.Zero);

        private readonly InMemoryCipherSettingsRepository _repository = new();

        private EnigmaKeysHandler CreateTarget(string userId = UserA)
            => new(_repository, TestCiphers.Mapper, new FakeCurrentUser(userId), new FixedTimeProvider(Now), NullLogger<EnigmaKeysHandler>.Instance);

        /// <summary>An Enigma I with rotors I-II-III, reflector B, rings A and no plugs.</summary>
        private static EnigmaSettingDto EnigmaI() => EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor)) with { Plugboard = new List<string>() };

        private async Task<CipherSetting> SeedAsync(string? ownerUserId)
        {
            var setting = EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor);
            setting.OwnerUserId = ownerUserId;
            return await _repository.CreateAsync(setting);
        }

        private static EnigmaKeysResponse Response(CipherKeysResult result)
            => Assert.IsType<EnigmaKeysResponse>(Assert.IsType<CipherKeysResult.Pressed>(result).Response);

        private static IReadOnlyList<string> AssertInvalid(CipherKeysResult result, string field)
        {
            var invalid = Assert.IsType<CipherKeysResult.Invalid>(result);
            Assert.Equal(field, invalid.Field);
            return invalid.Errors;
        }

        [Fact]
        public async Task Press_InlineEnigmaI_MatchesTheTextbookVector()
        {
            // Act: Enigma I, I-II-III, B, rings and positions AAA, no plugs: AAAAA -> BDZGO.
            var result = await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Input = "aaaaa" }, CancellationToken.None);

            // Assert
            var body = Response(result);
            Assert.Equal("BDZGO", new string(body.Steps.Select(s => s.Output).ToArray()));
            Assert.Equal(EnigmaModels.EnigmaI, body.Model);
            Assert.Equal("AAF", body.Positions);
            Assert.Null(body.ReflectorPosition);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Press_SplitIntoBatches_GivesTheSameOutputAsOneBatch()
        {
            // Arrange
            var target = CreateTarget();

            // Act: carry the returned positions into the next batch, as a client does.
            var first = Response(await target.PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Input = "AA" }, CancellationToken.None));
            var second = Response(await target.PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Positions = first.Positions, Input = "AAA" }, CancellationToken.None));

            // Assert
            Assert.Equal("BDZGO", new string(first.Steps.Concat(second.Steps).Select(s => s.Output).ToArray()));
        }

        [Fact]
        public async Task Press_ReportsStepsAndTheDoubleStep()
        {
            // Act: ADU -> ADV -> AEW -> BFX, the middle rotor double-stepping on the last key.
            var result = await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Positions = "adu", Input = "AAA" }, CancellationToken.None);

            // Assert
            var steps = Response(result).Steps;
            Assert.Equal(new[] { "ADV", "AEW", "BFX" }, steps.Select(s => s.Positions));
            Assert.Equal(new[] { 2 }, steps[0].SteppedRotors);
            Assert.False(steps[1].DoubleStep);
            Assert.True(steps[2].DoubleStep);
            Assert.Equal("BFX", Response(result).Positions);
        }

        [Fact]
        public async Task Press_TracesTheSignalThroughEveryPart()
        {
            // Act
            var step = Response(await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Input = "A" }, CancellationToken.None)).Steps.Single();

            // Assert: plugboard, entry wheel, 3 rotors, reflector, 3 rotors, entry wheel, plugboard.
            Assert.Equal(11, step.Path.Count);
            Assert.Equal("Reflector", step.Path[5].Part);
            Assert.Equal(new[] { 2, 1, 0 }, step.Path.Skip(2).Take(3).Select(s => s.Slot!.Value));
            Assert.Equal(step.Output, step.Path[^1].Letter);
            Assert.True(step.Path[^1].Returning);
        }

        [Fact]
        public async Task Press_BypassCharacter_PassesThroughWithoutStepping()
        {
            // Act
            var step = Response(await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Input = " " }, CancellationToken.None)).Steps.Single();

            // Assert
            Assert.Equal(' ', step.Output);
            Assert.Empty(step.Path);
            Assert.Empty(step.SteppedRotors);
            Assert.Equal("AAA", step.Positions);
        }

        [Fact]
        public async Task Press_StoredSetting_UsesItAndRecordsTodayOnce()
        {
            // Arrange
            var stored = await SeedAsync(UserA);
            var target = CreateTarget();

            // Act
            var first = await target.PressAsync(new EnigmaKeysRequest { CipherSettingId = stored.Id, Revision = 1, Input = "HELLO" }, CancellationToken.None);
            await target.PressAsync(new EnigmaKeysRequest { CipherSettingId = stored.Id, Positions = Response(first).Positions, Input = "WORLD" }, CancellationToken.None);

            // Assert
            Assert.Equal(5, Response(first).Steps.Count);
            Assert.Equal(new DateOnly(2026, 12, 2), _repository.All.Single(s => s.Id == stored.Id).Date);
            Assert.Equal(1, _repository.TouchWrites);
            Assert.Equal(1, _repository.All.Single(s => s.Id == stored.Id).Revision);
        }

        [Fact]
        public async Task Press_StaleRevision_ReportsTheCurrentRevision()
        {
            // Arrange
            var stored = await SeedAsync(UserA);

            // Act
            var result = await CreateTarget().PressAsync(new EnigmaKeysRequest { CipherSettingId = stored.Id, Revision = 3, Input = "A" }, CancellationToken.None);

            // Assert
            Assert.Equal(1, Assert.IsType<CipherKeysResult.StaleRevision>(result).CurrentRevision);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Theory]
        [InlineData(UserB)]
        [InlineData(null)]
        public async Task Press_SettingNotOwnedByCurrentUser_IsNotFound(string? ownerUserId)
        {
            // Arrange
            var stored = await SeedAsync(ownerUserId);

            // Act
            var result = await CreateTarget(UserA).PressAsync(new EnigmaKeysRequest { CipherSettingId = stored.Id, Input = "A" }, CancellationToken.None);

            // Assert
            Assert.IsType<CipherKeysResult.SettingNotFound>(result);
        }

        [Fact]
        public async Task Press_StoredSettingOfAnotherType_IsInvalid()
        {
            // Arrange
            var stored = await _repository.CreateAsync(new CaesarMachineSetting { Name = "Caesar", OwnerUserId = UserA });

            // Act & Assert
            AssertInvalid(await CreateTarget().PressAsync(new EnigmaKeysRequest { CipherSettingId = stored.Id, Input = "A" }, CancellationToken.None), "cipherSettingId");
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Press_BothOrNeitherSource_IsInvalid()
        {
            // Arrange
            var stored = await SeedAsync(UserA);
            var target = CreateTarget();

            // Act & Assert
            AssertInvalid(await target.PressAsync(new EnigmaKeysRequest { Input = "A" }, CancellationToken.None), "setting");
            AssertInvalid(await target.PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), CipherSettingId = stored.Id, Input = "A" }, CancellationToken.None), "setting");
        }

        [Fact]
        public async Task Press_InvalidInlineSetting_ReturnsValidatorErrors()
        {
            // Arrange: rotor I twice on an Enigma I
            var dto = EnigmaI();
            dto.Rotors[1] = dto.Rotors[0];

            // Act
            var errors = AssertInvalid(await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = dto, Input = "A" }, CancellationToken.None), "setting");

            // Assert
            Assert.Contains(errors, e => e.Contains("more than once"));
        }

        [Fact]
        public async Task Press_WrongNumberOfPositions_IsInvalid()
        {
            // Act & Assert
            AssertInvalid(await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Positions = "AB", Input = "A" }, CancellationToken.None), "positions");
        }

        [Fact]
        public async Task Press_ReflectorPositionOnAFixedReflector_IsInvalid()
        {
            // Act & Assert
            AssertInvalid(await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), ReflectorPosition = "C", Input = "A" }, CancellationToken.None), "reflectorPosition");
        }

        [Fact]
        public async Task Press_SettableReflector_StartsAtTheGivenPositionAndReportsIt()
        {
            // Arrange: an Enigma K, whose reflector is settable but not driven.
            var k = EnigmaCatalog.Find(EnigmaModels.K)!;
            var dto = new EnigmaSettingDto(null, default, "Enigma", "K", null, null,
                k.Rotors.Take(3).Select(r => new RotorSettingDto(r.Name, "A", null, 0)).ToList(),
                new ReflectorSettingDto(null, k.Reflectors[0].Name), null, EnigmaModels.K);
            var target = CreateTarget();

            // Act
            var atA = Response(await target.PressAsync(new EnigmaKeysRequest { Setting = dto, Input = "AAAA" }, CancellationToken.None));
            var atC = Response(await target.PressAsync(new EnigmaKeysRequest { Setting = dto, ReflectorPosition = "c", Input = "AAAA" }, CancellationToken.None));

            // Assert
            Assert.Equal('A', atA.ReflectorPosition);
            Assert.Equal('C', atC.ReflectorPosition);
            Assert.NotEqual(atA.Steps.Select(s => s.Output), atC.Steps.Select(s => s.Output));
        }

        [Fact]
        public async Task Press_UnsupportedCharacter_IsInvalid()
        {
            // Act & Assert
            AssertInvalid(await CreateTarget().PressAsync(new EnigmaKeysRequest { Setting = EnigmaI(), Input = "HI!" }, CancellationToken.None), "input");
        }
    }
}
