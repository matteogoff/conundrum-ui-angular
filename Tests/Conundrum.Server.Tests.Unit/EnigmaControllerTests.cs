using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Controllers;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

namespace Conundrum.Server.Tests.Unit
{
    public class EnigmaControllerTests
    {
        private const string UserA = "user-a";
        private const string UserB = "user-b";
        private static readonly DateTimeOffset Now = new(2026, 12, 2, 15, 30, 0, TimeSpan.Zero);

        private readonly InMemoryCipherSettingsRepository _repository = new();

        private EnigmaController CreateTarget(string userId = UserA)
            => new(_repository, new FakeCurrentUser(userId), new FixedTimeProvider(Now), NullLogger<EnigmaController>.Instance);

        /// <summary>An Enigma I with rotors I-II-III, reflector B, rings A and no plugs.</summary>
        private static CipherSettingDto EnigmaI() => CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor)) with { Plugboard = new List<string>() };

        private async Task<EnigmaMachineSetting> SeedAsync(string? ownerUserId)
        {
            var setting = EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor);
            setting.OwnerUserId = ownerUserId;
            return await _repository.CreateAsync(setting);
        }

        private static ValidationProblemDetails AssertInvalid(ActionResult<KeysResponse> result, string field)
        {
            var problem = Assert.IsType<ValidationProblemDetails>(Assert.IsType<BadRequestObjectResult>(result.Result).Value);
            Assert.Contains(field, problem.Errors.Keys);
            return problem;
        }

        [Fact]
        public void GetCatalog_ListsEveryCoreModelWithReferenceTables()
        {
            // Act
            var catalog = CreateTarget().GetCatalog().Value!;

            // Assert
            Assert.Equal(EnigmaCatalog.Models.Select(m => m.Id), catalog.Models.Select(m => m.Id));
            var enigmaI = catalog.Models.Single(m => m.Id == EnigmaModels.EnigmaI);
            Assert.Equal("Lever", enigmaI.Stepping);
            Assert.True(enigmaI.UhrAllowed);
            Assert.Contains(enigmaI.Rotors, r => r is { Name: "I", Wiring: "EKMFLGDQVZNTOWYHXUSPAIBRCJ", Turnovers: "Q" });
            Assert.Contains(enigmaI.Reflectors, r => r is { Name: "D", Rewirable: true });
            Assert.NotEmpty(catalog.Models.Single(m => m.Id == EnigmaModels.M4).GreekWheels);
            Assert.Equal(40, catalog.Uhr.Positions);
            Assert.Equal(4, catalog.Uhr.TensCode.Count);
            Assert.Equal(26, catalog.UkwD.GermanToBletchley.Length);
        }

        [Fact]
        public async Task Keys_InlineEnigmaI_MatchesTheTextbookVector()
        {
            // Act: Enigma I, I-II-III, B, rings and positions AAA, no plugs: AAAAA -> BDZGO.
            var result = await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), Input = "aaaaa" }, CancellationToken.None);

            // Assert
            var body = result.Value!;
            Assert.Equal("BDZGO", new string(body.Steps.Select(s => s.Output).ToArray()));
            Assert.Equal(EnigmaModels.EnigmaI, body.Model);
            Assert.Equal("AAF", body.Positions);
            Assert.Null(body.ReflectorPosition);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Keys_SplitIntoBatches_GivesTheSameOutputAsOneBatch()
        {
            // Arrange
            var target = CreateTarget();

            // Act: carry the returned positions into the next batch, as a client does.
            var first = (await target.Keys(new KeysRequest { Setting = EnigmaI(), Input = "AA" }, CancellationToken.None)).Value!;
            var second = (await target.Keys(new KeysRequest { Setting = EnigmaI(), Positions = first.Positions, Input = "AAA" }, CancellationToken.None)).Value!;

            // Assert
            Assert.Equal("BDZGO", new string(first.Steps.Concat(second.Steps).Select(s => s.Output).ToArray()));
        }

        [Fact]
        public async Task Keys_ReportsStepsAndTheDoubleStep()
        {
            // Act: ADU -> ADV -> AEW -> BFX, the middle rotor double-stepping on the last key.
            var result = await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), Positions = "adu", Input = "AAA" }, CancellationToken.None);

            // Assert
            var steps = result.Value!.Steps;
            Assert.Equal(new[] { "ADV", "AEW", "BFX" }, steps.Select(s => s.Positions));
            Assert.Equal(new[] { 2 }, steps[0].SteppedRotors);
            Assert.False(steps[1].DoubleStep);
            Assert.True(steps[2].DoubleStep);
            Assert.Equal("BFX", result.Value.Positions);
        }

        [Fact]
        public async Task Keys_TracesTheSignalThroughEveryPart()
        {
            // Act
            var step = (await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), Input = "A" }, CancellationToken.None)).Value!.Steps.Single();

            // Assert: plugboard, entry wheel, 3 rotors, reflector, 3 rotors, entry wheel, plugboard.
            Assert.Equal(11, step.Path.Count);
            Assert.Equal("Reflector", step.Path[5].Part);
            Assert.Equal(new[] { 2, 1, 0 }, step.Path.Skip(2).Take(3).Select(s => s.Slot!.Value));
            Assert.Equal(step.Output, step.Path[^1].Letter);
            Assert.True(step.Path[^1].Returning);
        }

        [Fact]
        public async Task Keys_BypassCharacter_PassesThroughWithoutStepping()
        {
            // Act
            var step = (await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), Input = " " }, CancellationToken.None)).Value!.Steps.Single();

            // Assert
            Assert.Equal(' ', step.Output);
            Assert.Empty(step.Path);
            Assert.Empty(step.SteppedRotors);
            Assert.Equal("AAA", step.Positions);
        }

        [Fact]
        public async Task Keys_StoredSetting_UsesItAndRecordsTodayOnce()
        {
            // Arrange
            var stored = await SeedAsync(UserA);
            var target = CreateTarget();

            // Act
            var first = await target.Keys(new KeysRequest { CipherSettingId = stored.Id, Revision = 1, Input = "HELLO" }, CancellationToken.None);
            await target.Keys(new KeysRequest { CipherSettingId = stored.Id, Positions = first.Value!.Positions, Input = "WORLD" }, CancellationToken.None);

            // Assert
            Assert.Equal(5, first.Value.Steps.Count);
            Assert.Equal(new DateOnly(2026, 12, 2), _repository.All.Single(s => s.Id == stored.Id).Date);
            Assert.Equal(1, _repository.TouchWrites);
            Assert.Equal(1, _repository.All.Single(s => s.Id == stored.Id).Revision);
        }

        [Fact]
        public async Task Keys_StaleRevision_ReturnsConflictWithTheCurrentRevision()
        {
            // Arrange
            var stored = await SeedAsync(UserA);

            // Act
            var result = await CreateTarget().Keys(new KeysRequest { CipherSettingId = stored.Id, Revision = 3, Input = "A" }, CancellationToken.None);

            // Assert
            var problem = Assert.IsType<ProblemDetails>(Assert.IsType<ConflictObjectResult>(result.Result).Value);
            Assert.Equal(1, problem.Extensions["revision"]);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Theory]
        [InlineData(UserB)]
        [InlineData(null)]
        public async Task Keys_SettingNotOwnedByCurrentUser_ReturnsNotFound(string? ownerUserId)
        {
            // Arrange
            var stored = await SeedAsync(ownerUserId);

            // Act
            var result = await CreateTarget(UserA).Keys(new KeysRequest { CipherSettingId = stored.Id, Input = "A" }, CancellationToken.None);

            // Assert
            Assert.IsType<NotFoundResult>(result.Result);
        }

        [Fact]
        public async Task Keys_BothOrNeitherSource_ReturnsValidationProblem()
        {
            // Arrange
            var stored = await SeedAsync(UserA);
            var target = CreateTarget();

            // Act & Assert
            AssertInvalid(await target.Keys(new KeysRequest { Input = "A" }, CancellationToken.None), "setting");
            AssertInvalid(await target.Keys(new KeysRequest { Setting = EnigmaI(), CipherSettingId = stored.Id, Input = "A" }, CancellationToken.None), "setting");
        }

        [Fact]
        public async Task Keys_InvalidInlineSetting_ReturnsValidatorErrors()
        {
            // Arrange: rotor I twice on an Enigma I
            var dto = EnigmaI();
            dto.Rotors[1] = dto.Rotors[0];

            // Act
            var problem = AssertInvalid(await CreateTarget().Keys(new KeysRequest { Setting = dto, Input = "A" }, CancellationToken.None), "setting");

            // Assert
            Assert.Contains(problem.Errors["setting"], e => e.Contains("more than once"));
        }

        [Fact]
        public async Task Keys_WrongNumberOfPositions_ReturnsValidationProblem()
        {
            // Act & Assert
            AssertInvalid(await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), Positions = "AB", Input = "A" }, CancellationToken.None), "positions");
        }

        [Fact]
        public async Task Keys_ReflectorPositionOnAFixedReflector_ReturnsValidationProblem()
        {
            // Act & Assert
            AssertInvalid(await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), ReflectorPosition = "C", Input = "A" }, CancellationToken.None), "reflectorPosition");
        }

        [Fact]
        public async Task Keys_SettableReflector_StartsAtTheGivenPositionAndReportsIt()
        {
            // Arrange: an Enigma K, whose reflector is settable but not driven.
            var k = EnigmaCatalog.Find(EnigmaModels.K)!;
            var dto = new CipherSettingDto(null, default, "Enigma", "K", null, null,
                k.Rotors.Take(3).Select(r => new RotorSettingDto(r.Name, "A", null, 0)).ToList(),
                new ReflectorSettingDto(null, k.Reflectors[0].Name), null, EnigmaModels.K);
            var target = CreateTarget();

            // Act
            var atA = (await target.Keys(new KeysRequest { Setting = dto, Input = "AAAA" }, CancellationToken.None)).Value!;
            var atC = (await target.Keys(new KeysRequest { Setting = dto, ReflectorPosition = "c", Input = "AAAA" }, CancellationToken.None)).Value!;

            // Assert
            Assert.Equal('A', atA.ReflectorPosition);
            Assert.Equal('C', atC.ReflectorPosition);
            Assert.NotEqual(atA.Steps.Select(s => s.Output), atC.Steps.Select(s => s.Output));
        }

        [Fact]
        public async Task Keys_UnsupportedCharacter_ReturnsValidationProblem()
        {
            // Act & Assert
            AssertInvalid(await CreateTarget().Keys(new KeysRequest { Setting = EnigmaI(), Input = "HI!" }, CancellationToken.None), "input");
        }
    }
}
