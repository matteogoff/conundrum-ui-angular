using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Controllers;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Conundrum.Server.Tests.Unit
{
    public class CipherSettingsControllerTests
    {
        private const string UserA = "user-a";
        private const string UserB = "user-b";

        private readonly InMemoryCipherSettingsRepository _repository = new();

        private CipherSettingsController CreateTarget(string userId = UserA)
            => new(_repository, TestCiphers.Mapper, new FakeCurrentUser(userId), Options.Create(new CipherSettingsOptions()));

        private async Task<CipherSetting> SeedAsync(string? ownerUserId, string name = "Seeded", EnigmaPreset preset = EnigmaPreset.OneRotor)
        {
            var setting = EnigmaMachineFactory.CreateSetting(preset);
            setting.Name = name;
            setting.OwnerUserId = ownerUserId;
            return await _repository.CreateAsync(setting);
        }

        [Fact]
        public async Task Create_ValidSetting_ReturnsCreatedWithId()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));

            // Act
            var result = await CreateTarget().Create(dto, CancellationToken.None);

            // Assert
            var created = Assert.IsType<CreatedAtActionResult>(result.Result);
            var body = Assert.IsType<EnigmaSettingDto>(created.Value);
            Assert.False(string.IsNullOrEmpty(body.Id));
        }

        [Fact]
        public async Task Create_WithIdInBody_StoresNewIdOwnedByCurrentUser()
        {
            // Arrange
            var other = await SeedAsync(UserB);
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Id = other.Id };

            // Act
            var result = await CreateTarget(UserA).Create(dto, CancellationToken.None);

            // Assert
            var body = Assert.IsType<EnigmaSettingDto>(Assert.IsType<CreatedAtActionResult>(result.Result).Value);
            Assert.NotEqual(other.Id, body.Id);
            Assert.Equal(UserA, _repository.All.Single(s => s.Id == body.Id).OwnerUserId);
            Assert.Equal(UserB, _repository.All.Single(s => s.Id == other.Id).OwnerUserId);
        }

        [Fact]
        public async Task Create_InvalidSetting_ReturnsValidationProblem()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Plugboard = new List<string> { "AA" } };

            // Act
            var result = await CreateTarget().Create(dto, CancellationToken.None);

            // Assert
            var bad = Assert.IsType<BadRequestObjectResult>(result.Result);
            var problem = Assert.IsType<ValidationProblemDetails>(bad.Value);
            Assert.Contains(problem.Errors["setting"], e => e.StartsWith("Plugboard pair"));
        }

        [Fact]
        public async Task Create_BelowCap_ReturnsCreated()
        {
            // Arrange: one under the default cap of 50, plus other users' settings and templates that don't count
            for (int i = 0; i < 49; i++)
            {
                await SeedAsync(UserA);
            }
            await SeedAsync(UserB);
            await SeedAsync(null);
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));

            // Act
            var result = await CreateTarget(UserA).Create(dto, CancellationToken.None);

            // Assert
            Assert.IsType<CreatedAtActionResult>(result.Result);
            Assert.Equal(50, await _repository.CountAsync(UserA));
        }

        [Fact]
        public async Task Create_AtCap_ReturnsConflictProblem()
        {
            // Arrange
            for (int i = 0; i < 50; i++)
            {
                await SeedAsync(UserA);
            }
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));

            // Act
            var result = await CreateTarget(UserA).Create(dto, CancellationToken.None);

            // Assert
            var conflict = Assert.IsType<ConflictObjectResult>(result.Result);
            var problem = Assert.IsType<ProblemDetails>(conflict.Value);
            Assert.Equal(409, problem.Status);
            Assert.Contains("at most 50", problem.Detail);
            Assert.Equal(50, await _repository.CountAsync(UserA));
        }

        [Fact]
        public async Task List_ReturnsOnlyCurrentUsersSettings_SortedByName()
        {
            // Arrange
            await SeedAsync(UserA, "Zulu");
            await SeedAsync(UserA, "Alpha");
            await SeedAsync(UserB, "Bravo");
            await SeedAsync(null, "Template");

            // Act
            var result = await CreateTarget(UserA).List(CancellationToken.None);

            // Assert
            Assert.Equal(new[] { "Alpha", "Zulu" }, result.Select(s => s.Name));
        }

        [Fact]
        public async Task Get_OwnSetting_ReturnsIt()
        {
            // Arrange
            var stored = await SeedAsync(UserA, "Mine");

            // Act
            var result = await CreateTarget(UserA).Get(stored.Id!, CancellationToken.None);

            // Assert
            Assert.Equal("Mine", result.Value!.Name);
        }

        [Fact]
        public async Task Update_OwnSetting_ReplacesAndKeepsOwner()
        {
            // Arrange
            var stored = await SeedAsync(UserA, "Before");
            var dto = TestCiphers.Mapper.ToDto(stored) with { Name = "After" };

            // Act
            var result = await CreateTarget(UserA).Update(stored.Id!, dto, CancellationToken.None);

            // Assert
            Assert.Equal("After", result.Value!.Name);
            var saved = _repository.All.Single(s => s.Id == stored.Id);
            Assert.Equal("After", saved.Name);
            Assert.Equal(UserA, saved.OwnerUserId);
        }

        [Fact]
        public async Task Create_IgnoresTheRevisionInTheBody()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor)) with { Revision = 9 };

            // Act
            var result = await CreateTarget().Create(dto, CancellationToken.None);

            // Assert
            var body = Assert.IsType<EnigmaSettingDto>(Assert.IsType<CreatedAtActionResult>(result.Result).Value);
            Assert.Equal(1, body.Revision);
            Assert.Equal(1, _repository.All.Single().Revision);
        }

        [Fact]
        public async Task Update_WithCurrentRevision_SavesAndBumpsIt()
        {
            // Arrange
            var stored = await SeedAsync(UserA, "Before");
            var target = CreateTarget(UserA);

            // Act
            var first = await target.Update(stored.Id!, TestCiphers.Mapper.ToDto(stored) with { Name = "Once" }, CancellationToken.None);
            var second = await target.Update(stored.Id!, first.Value! with { Name = "Twice" }, CancellationToken.None);

            // Assert
            Assert.Equal(2, first.Value.Revision);
            Assert.Equal(3, second.Value!.Revision);
            Assert.Equal(("Twice", 3), (_repository.All.Single().Name, _repository.All.Single().Revision));
        }

        [Fact]
        public async Task Update_WithStaleRevision_ReturnsConflictAndKeepsStored()
        {
            // Arrange: two copies loaded at revision 1; the first one is saved.
            var stored = await SeedAsync(UserA, "Before");
            var target = CreateTarget(UserA);
            await target.Update(stored.Id!, TestCiphers.Mapper.ToDto(stored) with { Name = "First" }, CancellationToken.None);

            // Act
            var result = await target.Update(stored.Id!, TestCiphers.Mapper.ToDto(stored) with { Name = "Second" }, CancellationToken.None);

            // Assert
            var problem = Assert.IsType<ProblemDetails>(Assert.IsType<ConflictObjectResult>(result.Result).Value);
            Assert.Equal(409, problem.Status);
            Assert.Equal(("First", 2), (_repository.All.Single().Name, _repository.All.Single().Revision));
        }

        [Fact]
        public async Task Update_WithoutRevision_AlwaysSaves()
        {
            // Arrange
            var stored = await SeedAsync(UserA, "Before");
            var target = CreateTarget(UserA);
            await target.Update(stored.Id!, TestCiphers.Mapper.ToDto(stored) with { Name = "First" }, CancellationToken.None);

            // Act
            var result = await target.Update(stored.Id!, TestCiphers.Mapper.ToDto(stored) with { Name = "Second", Revision = null }, CancellationToken.None);

            // Assert
            Assert.Equal(3, result.Value!.Revision);
            Assert.Equal("Second", _repository.All.Single().Name);
        }

        [Fact]
        public async Task Update_InvalidSetting_ReturnsValidationProblemAndKeepsStored()
        {
            // Arrange
            var stored = await SeedAsync(UserA, "Valid");
            var dto = (EnigmaSettingDto)TestCiphers.Mapper.ToDto(stored) with { Name = "Invalid", Plugboard = new List<string> { "AA" } };

            // Act
            var result = await CreateTarget(UserA).Update(stored.Id!, dto, CancellationToken.None);

            // Assert
            Assert.IsType<ValidationProblemDetails>(Assert.IsType<BadRequestObjectResult>(result.Result).Value);
            Assert.Equal("Valid", _repository.All.Single(s => s.Id == stored.Id).Name);
        }

        [Fact]
        public async Task Update_ToAnotherType_ReturnsValidationProblemAndKeepsStored()
        {
            // Arrange
            var stored = await SeedAsync(UserA, "Enigma");
            var dto = new CaesarSettingDto(stored.Id, stored.Date, "Caesar", "Caesar", null, null, "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "A", stored.Revision);

            // Act
            var result = await CreateTarget(UserA).Update(stored.Id!, dto, CancellationToken.None);

            // Assert
            var problem = Assert.IsType<ValidationProblemDetails>(Assert.IsType<BadRequestObjectResult>(result.Result).Value);
            Assert.Contains("can't be changed to 'Caesar'", Assert.Single(problem.Errors["setting"]));
            Assert.Equal("Enigma", Assert.IsType<EnigmaMachineSetting>(_repository.All.Single()).Name);
        }

        [Fact]
        public async Task Update_MismatchedId_ReturnsValidationProblem()
        {
            // Arrange
            var created = await SeedAsync(UserA);
            var dto = TestCiphers.Mapper.ToDto(created) with { Id = "ffffffffffffffffffffffff" };

            // Act
            var result = await CreateTarget().Update(created.Id!, dto, CancellationToken.None);

            // Assert
            Assert.IsType<BadRequestObjectResult>(result.Result);
        }

        [Fact]
        public async Task GetUpdateDelete_UnknownId_ReturnNotFound()
        {
            // Arrange
            var target = CreateTarget();
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));

            // Act & Assert
            Assert.IsType<NotFoundResult>((await target.Get("missing", CancellationToken.None)).Result);
            Assert.IsType<NotFoundResult>((await target.Update("missing", dto, CancellationToken.None)).Result);
            Assert.IsType<NotFoundResult>(await target.Delete("missing", CancellationToken.None));
        }

        [Theory]
        [InlineData(UserB)]
        [InlineData(null)]
        public async Task GetUpdateDelete_SettingNotOwnedByCurrentUser_ReturnNotFoundAndLeaveItAlone(string? ownerUserId)
        {
            // Arrange: another user's setting, or a preset template (no owner)
            var stored = await SeedAsync(ownerUserId, "Not mine");
            var target = CreateTarget(UserA);
            var dto = TestCiphers.Mapper.ToDto(stored) with { Name = "Hijacked" };

            // Act & Assert
            Assert.IsType<NotFoundResult>((await target.Get(stored.Id!, CancellationToken.None)).Result);
            Assert.IsType<NotFoundResult>((await target.Update(stored.Id!, dto, CancellationToken.None)).Result);
            Assert.IsType<NotFoundResult>(await target.Delete(stored.Id!, CancellationToken.None));
            var unchanged = _repository.All.Single(s => s.Id == stored.Id);
            Assert.Equal("Not mine", unchanged.Name);
            Assert.Equal(ownerUserId, unchanged.OwnerUserId);
        }
    }

    public class EncryptControllerTests
    {
        private const string UserA = "user-a";
        private const string UserB = "user-b";
        private static readonly DateTimeOffset Now = new(2026, 12, 2, 15, 30, 0, TimeSpan.Zero);

        private readonly InMemoryCipherSettingsRepository _repository = new();

        private EncryptController CreateTarget(string userId = UserA)
            => new(NullLogger<EncryptController>.Instance, _repository, new FakeCurrentUser(userId), new FixedTimeProvider(Now));

        private async Task<CipherSetting> SeedAsync(string? ownerUserId, EnigmaPreset preset = EnigmaPreset.ThreeRotor)
        {
            var setting = EnigmaMachineFactory.CreateSetting(preset);
            setting.OwnerUserId = ownerUserId;
            return await _repository.CreateAsync(setting);
        }

        [Fact]
        public async Task Encode_WithoutSettingId_UsesOneRotorPreset()
        {
            // Arrange
            var expected = EnigmaMachineFactory.Create(EnigmaPreset.OneRotor);

            // Act
            var result = await CreateTarget().Encode(new EncodeRequest { Input = "hello world" }, CancellationToken.None);

            // Assert
            Assert.Equal(new string("HELLO WORLD".Select(expected.Encode).ToArray()), result.Value!.Output);
            Assert.Equal("hello world", result.Value.Input);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Encode_WithSettingId_UsesStoredSettingAndDecodesSymmetrically()
        {
            // Arrange
            var stored = await SeedAsync(UserA);
            var target = CreateTarget();

            // Act
            var encoded = await target.Encode(new EncodeRequest { Input = "ATTACK AT DAWN", CipherSettingId = stored.Id }, CancellationToken.None);
            var decoded = await target.Encode(new EncodeRequest { Input = encoded.Value!.Output, CipherSettingId = stored.Id }, CancellationToken.None);
            var preset = await target.Encode(new EncodeRequest { Input = "ATTACK AT DAWN" }, CancellationToken.None);

            // Assert
            Assert.Equal("ATTACK AT DAWN", decoded.Value!.Output);
            Assert.NotEqual(preset.Value!.Output, encoded.Value.Output);
            // The preset is an Enigma I with rotors I-II-III, keyed left to right.
            Assert.Equal(new[] { "0:I", "1:II", "2:III" }, encoded.Value.Positions.Keys);
        }

        [Fact]
        public async Task Encode_WithOwnSetting_SetsLastUsedDateToTodayWithOneWriteADay()
        {
            // Arrange
            var stored = await SeedAsync(UserA);
            var target = CreateTarget();

            // Act
            await target.Encode(new EncodeRequest { Input = "ONE", CipherSettingId = stored.Id }, CancellationToken.None);
            await target.Encode(new EncodeRequest { Input = "TWO", CipherSettingId = stored.Id }, CancellationToken.None);

            // Assert
            Assert.Equal(new DateOnly(2026, 12, 2), _repository.All.Single(s => s.Id == stored.Id).Date);
            Assert.Equal(1, _repository.TouchWrites);
        }

        [Theory]
        [InlineData(UserB)]
        [InlineData(null)]
        public async Task Encode_SettingNotOwnedByCurrentUser_ReturnsNotFound(string? ownerUserId)
        {
            // Arrange
            var stored = await SeedAsync(ownerUserId);

            // Act
            var result = await CreateTarget(UserA).Encode(new EncodeRequest { Input = "A", CipherSettingId = stored.Id }, CancellationToken.None);

            // Assert
            Assert.IsType<NotFoundResult>(result.Result);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Encode_SettingOfAnotherType_ReturnsValidationProblem()
        {
            // Arrange
            var stored = await _repository.CreateAsync(new CaesarMachineSetting { Name = "Caesar", OwnerUserId = UserA });

            // Act
            var result = await CreateTarget().Encode(new EncodeRequest { Input = "A", CipherSettingId = stored.Id }, CancellationToken.None);

            // Assert
            var bad = Assert.IsType<BadRequestObjectResult>(result.Result);
            Assert.Contains("cipherSettingId", Assert.IsType<ValidationProblemDetails>(bad.Value).Errors.Keys);
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Encode_UnknownSettingId_ReturnsNotFound()
        {
            // Act
            var result = await CreateTarget().Encode(new EncodeRequest { Input = "A", CipherSettingId = "665f1c2e9b1d4a3f2c8e7a10" }, CancellationToken.None);

            // Assert
            Assert.IsType<NotFoundResult>(result.Result);
        }

        [Fact]
        public async Task Encode_UnsupportedCharacter_ReturnsValidationProblem()
        {
            // Act
            var result = await CreateTarget().Encode(new EncodeRequest { Input = "HI!" }, CancellationToken.None);

            // Assert
            var bad = Assert.IsType<BadRequestObjectResult>(result.Result);
            Assert.Contains("input", Assert.IsType<ValidationProblemDetails>(bad.Value).Errors.Keys);
        }
    }
}
