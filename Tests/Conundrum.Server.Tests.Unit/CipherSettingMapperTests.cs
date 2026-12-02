using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;

namespace Conundrum.Server.Tests.Unit
{
    public class CipherSettingMapperTests
    {
        [Fact]
        public void ToDto_TryToDomain_RoundTrip_PreservesSetting()
        {
            // Arrange
            var original = EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor);
            original.Id = "665f1c2e9b1d4a3f2c8e7a10";

            // Act
            var dto = CipherSettingMapper.ToDto(original);
            var ok = CipherSettingMapper.TryToDomain(dto, out var result, out var errors);

            // Assert
            Assert.True(ok, string.Join("; ", errors));
            Assert.Equal(original.Id, result!.Id);
            Assert.Equal(original.Name, result.Name);
            Assert.Equal(original.Plugboard.Pairs, result.Plugboard.Pairs);
            Assert.Equal(original.BypassCharacters, result.BypassCharacters);
            Assert.Equal(original.Rotors.Select(r => r.Map), result.Rotors.Select(r => r.Map));
            Assert.Equal(" -", dto.BypassCharacters);
            Assert.Equal(new[] { "CJ" }, dto.Plugboard);
        }

        [Fact]
        public void TryToDomain_DefaultsMissingTypeToEnigma()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Type = null };

            // Act
            var ok = CipherSettingMapper.TryToDomain(dto, out var result, out _);

            // Assert
            Assert.True(ok);
            Assert.Equal("Enigma", result!.Type);
        }

        [Fact]
        public void TryToDomain_MultiCharacterStartingPosition_ReturnsError()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));
            dto.Rotors[0] = dto.Rotors[0] with { StartingPosition = "AB" };

            // Act
            var ok = CipherSettingMapper.TryToDomain(dto, out var result, out var errors);

            // Assert
            Assert.False(ok);
            Assert.Null(result);
            Assert.Contains(errors, e => e.Contains("starting position"));
        }

        [Fact]
        public void TryToDomain_InvalidRotorMap_ReturnsValidatorError()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));
            dto.Rotors[0] = dto.Rotors[0] with { Map = "ABC" };

            // Act
            var ok = CipherSettingMapper.TryToDomain(dto, out _, out var errors);

            // Assert
            Assert.False(ok);
            Assert.Contains(errors, e => e.StartsWith("Rotor 1 map"));
        }
    }
}
