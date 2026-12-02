using conundrum_ui_angular.Server.Controllers;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;

namespace Conundrum.Server.Tests.Unit
{
    public class CipherSettingsControllerTests
    {
        private readonly InMemoryCipherSettingsRepository _repository = new();
        private CipherSettingsController CreateTarget() => new(_repository);

        [Fact]
        public async Task Create_ValidSetting_ReturnsCreatedWithId()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));

            // Act
            var result = await CreateTarget().Create(dto, CancellationToken.None);

            // Assert
            var created = Assert.IsType<CreatedAtActionResult>(result.Result);
            var body = Assert.IsType<CipherSettingDto>(created.Value);
            Assert.False(string.IsNullOrEmpty(body.Id));
        }

        [Fact]
        public async Task Create_InvalidSetting_ReturnsValidationProblem()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Plugboard = new List<string> { "AA" } };

            // Act
            var result = await CreateTarget().Create(dto, CancellationToken.None);

            // Assert
            var bad = Assert.IsType<BadRequestObjectResult>(result.Result);
            var problem = Assert.IsType<ValidationProblemDetails>(bad.Value);
            Assert.Contains(problem.Errors["setting"], e => e.StartsWith("Plugboard pair"));
        }

        [Fact]
        public async Task Update_MismatchedId_ReturnsValidationProblem()
        {
            // Arrange
            var created = await _repository.CreateAsync(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));
            var dto = CipherSettingMapper.ToDto(created) with { Id = "ffffffffffffffffffffffff" };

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
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));

            // Act & Assert
            Assert.IsType<NotFoundResult>((await target.Get("missing", CancellationToken.None)).Result);
            Assert.IsType<NotFoundResult>((await target.Update("missing", dto, CancellationToken.None)).Result);
            Assert.IsType<NotFoundResult>(await target.Delete("missing", CancellationToken.None));
        }
    }

    public class EncryptControllerTests
    {
        private readonly InMemoryCipherSettingsRepository _repository = new();
        private EncryptController CreateTarget() => new(NullLogger<EncryptController>.Instance, _repository);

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
        }

        [Fact]
        public async Task Encode_WithSettingId_UsesStoredSettingAndDecodesSymmetrically()
        {
            // Arrange
            var stored = await _repository.CreateAsync(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor));
            var target = CreateTarget();

            // Act
            var encoded = await target.Encode(new EncodeRequest { Input = "ATTACK AT DAWN", CipherSettingId = stored.Id }, CancellationToken.None);
            var decoded = await target.Encode(new EncodeRequest { Input = encoded.Value!.Output, CipherSettingId = stored.Id }, CancellationToken.None);
            var preset = await target.Encode(new EncodeRequest { Input = "ATTACK AT DAWN" }, CancellationToken.None);

            // Assert
            Assert.Equal("ATTACK AT DAWN", decoded.Value!.Output);
            Assert.NotEqual(preset.Value!.Output, encoded.Value.Output);
            Assert.Equal(new[] { "0:I", "1:II", "2:III" }, encoded.Value.Positions.Keys);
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
