using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Caesar;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using Microsoft.Extensions.Logging.Abstractions;

namespace Conundrum.Server.Tests.Unit
{
    public class CaesarCatalogProviderTests
    {
        [Fact]
        public void GetCatalog_EveryPresetIsAValidSetting()
        {
            // Act
            var catalog = Assert.IsType<CaesarCatalogDto>(new CaesarCatalogProvider().GetCatalog());

            // Assert
            Assert.Contains(catalog.Presets, p => p is { Name: "Identity", Map: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", StartingPosition: "A", Step: 1 });
            Assert.Contains(catalog.Multipliers, m => m is { Multiplier: 5, Map: "AFKPUZEJOTYDINSXCHMRWBGLQV" });
            Assert.All(catalog.Presets, p =>
            {
                var dto = new CaesarSettingDto(null, default, null, p.Name, p.Description, null, p.Map, p.StartingPosition, Step: p.Step);
                Assert.True(CaesarSettingMapper.TryToDomain(dto, out _, out var errors), string.Join(" ", errors));
            });
        }
    }

    public class CaesarSettingMapperTests
    {
        private static CaesarSettingDto Dto() => new("665f1c2e9b1d4a3f2c8e7a10", new DateOnly(2026, 12, 18), "Caesar", "Keyword", "A summary", " -",
            "KRYPTOSABCDEFGHIJLMNQUVWXZ", "K", 4, 0);

        [Fact]
        public void RoundTrip_KeepsEveryField()
        {
            // Act
            Assert.True(CaesarSettingMapper.TryToDomain(Dto(), out var setting, out var errors));

            // Assert
            Assert.Empty(errors);
            Assert.Equal(new[] { ' ', '-' }, setting.BypassCharacters);
            Assert.Equal(Dto(), CaesarSettingMapper.ToDto(setting));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("caesar")]
        public void TryToDomain_StoresTheCanonicalType(string? type)
        {
            // Act
            Assert.True(CaesarSettingMapper.TryToDomain(Dto() with { Type = type, BypassCharacters = null, Revision = null }, out var setting, out _));

            // Assert
            Assert.Equal("Caesar", setting.Type);
            Assert.Empty(setting.BypassCharacters);
            Assert.Equal(1, setting.Revision);
        }

        [Fact]
        public void TryToDomain_NoStep_MeansOne()
        {
            // Act: a client or a saved message from before there was a step
            Assert.True(CaesarSettingMapper.TryToDomain(Dto() with { Step = null }, out var setting, out _));

            // Assert
            Assert.Equal(1, setting.Step);
            Assert.Equal(1, CaesarSettingMapper.ToDto(setting).Step);
        }

        public static TheoryData<CaesarSettingDto, string> Invalid => new()
        {
            { Dto() with { Type = "Enigma" }, "Type must be" },
            { Dto() with { Name = " " }, "Name is required" },
            { Dto() with { Map = "ABC" }, "Map must" },
            { Dto() with { Map = null! }, "Map must" },
            { Dto() with { StartingPosition = "" }, "Starting position must" },
            { Dto() with { StartingPosition = "AB" }, "Starting position must" },
            { Dto() with { StartingPosition = null! }, "Starting position must" },
            { Dto() with { Step = 26 }, "Step must" },
            { Dto() with { BypassCharacters = " X" }, "Bypass characters must not" },
        };

        [Theory]
        [MemberData(nameof(Invalid))]
        public void TryToDomain_InvalidSetting_ReturnsTheValidatorsError(CaesarSettingDto dto, string error)
        {
            // Act & Assert
            Assert.False(CaesarSettingMapper.TryToDomain(dto, out var setting, out var errors));
            Assert.Null(setting);
            Assert.StartsWith(error, Assert.Single(errors));
        }
    }

    public class CaesarKeysHandlerTests
    {
        private const string UserA = "user-a";
        private const string UserB = "user-b";
        private static readonly DateTimeOffset Now = new(2026, 12, 18, 15, 30, 0, TimeSpan.Zero);

        private readonly InMemoryCipherSettingsRepository _repository = new();

        private CaesarKeysHandler CreateTarget(string userId = UserA)
            => new(_repository, TestCiphers.Mapper, new FakeCurrentUser(userId), new FixedTimeProvider(Now), NullLogger<CaesarKeysHandler>.Instance);

        private static CaesarSettingDto Identity(string start = "A")
            => new(null, default, "Caesar", "Identity", null, " ", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", start);

        private Task<CipherKeysResult> PressAsync(CaesarKeysRequest request) => CreateTarget().PressAsync(request, CancellationToken.None);

        private static CaesarKeysResponse Response(CipherKeysResult result)
            => Assert.IsType<CaesarKeysResponse>(Assert.IsType<CipherKeysResult.Pressed>(result).Response);

        private static string Output(CaesarKeysResponse response) => string.Concat(response.Steps.Select(s => s.Output));

        private static void AssertInvalid(CipherKeysResult result, string field)
            => Assert.Equal(field, Assert.IsType<CipherKeysResult.Invalid>(result).Field);

        private async Task<CipherSetting> SeedAsync(string ownerUserId)
        {
            Assert.True(CaesarSettingMapper.TryToDomain(Identity(), out var setting, out _));
            setting.OwnerUserId = ownerUserId;
            return await _repository.CreateAsync(setting);
        }

        [Theory]
        [InlineData("encrypt", "hello world", "IGOPT CVZUN")]
        [InlineData("decrypt", "igopt cvzun", "HELLO WORLD")]
        public async Task Press_InlineSetting_MatchesTheVectorInBothDirections(string direction, string input, string output)
        {
            // Act
            var body = Response(await PressAsync(new CaesarKeysRequest { Setting = Identity(), Direction = direction, Input = input }));

            // Assert: the space doesn't move the position, and each step reports where it ended up.
            Assert.Equal(output, Output(body));
            Assert.Equal("BCDEFFGHIJK", string.Concat(body.Steps.Select(s => s.Position)));
            Assert.Equal('K', body.Position);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Theory]
        [InlineData("encrypt", "HELLO", "IGOPT")]
        [InlineData("decrypt", "IGOPT", "HELLO")]
        public async Task Press_SplitIntoBatches_GivesTheSameOutputAsOneBatch(string direction, string input, string output)
        {
            // Act: carry the returned position into the next batch, as a client does.
            var first = Response(await PressAsync(new CaesarKeysRequest { Setting = Identity(), Direction = direction, Input = input[..2] }));
            var second = Response(await PressAsync(new CaesarKeysRequest { Setting = Identity(), Direction = direction, Position = first.Position.ToString(), Input = input[2..] }));

            // Assert
            Assert.Equal(output, Output(first) + Output(second));
        }

        [Theory]
        [InlineData("encrypt", "attack at dawn", "DWWDFN DW GDZQ")]
        [InlineData("decrypt", "dwwdfn dw gdzq", "ATTACK AT DAWN")]
        public async Task Press_StepZero_KeepsTheShiftInBothDirections(string direction, string input, string output)
        {
            // Act
            var body = Response(await PressAsync(new CaesarKeysRequest { Setting = Identity("D") with { Step = 0 }, Direction = direction, Input = input }));

            // Assert
            Assert.Equal(output, Output(body));
            Assert.All(body.Steps, s => Assert.Equal('D', s.Position));
        }

        [Fact]
        public async Task Press_PositionOverridesTheSettingsStart()
        {
            // Act: from Z the first letter isn't shifted.
            var body = Response(await PressAsync(new CaesarKeysRequest { Setting = Identity("M"), Direction = "encrypt", Position = "z", Input = "HELLO" }));

            // Assert
            Assert.Equal("HFNOS", Output(body));
        }

        [Fact]
        public async Task Press_NoInput_ReportsTheStartingPosition()
        {
            // Act
            var body = Response(await PressAsync(new CaesarKeysRequest { Setting = Identity("M"), Direction = "encrypt", Input = "" }));

            // Assert
            Assert.Empty(body.Steps);
            Assert.Equal('M', body.Position);
        }

        [Fact]
        public async Task Press_StoredSetting_RecordsTodayAndLeavesTheSettingAlone()
        {
            // Arrange
            var stored = await SeedAsync(UserA);

            // Act
            var body = Response(await PressAsync(new CaesarKeysRequest { CipherSettingId = stored.Id, Revision = 1, Direction = "encrypt", Position = "Q", Input = "HELLO" }));

            // Assert
            Assert.Equal(5, body.Steps.Count);
            var saved = Assert.IsType<CaesarMachineSetting>(_repository.All.Single());
            Assert.Equal(new DateOnly(2026, 12, 18), saved.Date);
            Assert.Equal('A', saved.StartingPosition);
            Assert.Equal(1, saved.Revision);
        }

        [Fact]
        public async Task Press_StoredSettingThatCannotBeUsed_IsReported()
        {
            // Arrange
            var mine = await SeedAsync(UserA);
            var theirs = await SeedAsync(UserB);
            var enigma = EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor);
            enigma.OwnerUserId = UserA;
            await _repository.CreateAsync(enigma);
            var broken = await _repository.CreateAsync(new CaesarMachineSetting { Name = "No map", OwnerUserId = UserA });
            CaesarKeysRequest On(string? id, int? revision = null) => new() { CipherSettingId = id, Revision = revision, Direction = "encrypt", Input = "A" };

            // Act & Assert
            Assert.Equal(1, Assert.IsType<CipherKeysResult.StaleRevision>(await PressAsync(On(mine.Id, 2))).CurrentRevision);
            Assert.IsType<CipherKeysResult.SettingNotFound>(await PressAsync(On(theirs.Id)));
            AssertInvalid(await PressAsync(On(enigma.Id)), "cipherSettingId");
            AssertInvalid(await PressAsync(On(broken.Id)), "setting");
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Press_InvalidSettingOrInput_IsInvalid()
        {
            // Act & Assert
            AssertInvalid(await PressAsync(new CaesarKeysRequest { Setting = Identity() with { Map = "ABC" }, Direction = "encrypt", Input = "A" }), "setting");
            AssertInvalid(await PressAsync(new CaesarKeysRequest { Setting = Identity(), Direction = "encrypt", Input = "HI!" }), "input");
            AssertInvalid(await PressAsync(new CaesarKeysRequest { Setting = Identity(), Direction = "decrypt", Input = "HI!" }), "input");
        }
    }
}
