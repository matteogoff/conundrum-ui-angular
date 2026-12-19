using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;

namespace Conundrum.Server.Tests.Unit
{
    public class EnigmaSettingMapperTests
    {
        [Fact]
        public void ToDto_TryToDomain_RoundTrip_PreservesSetting()
        {
            // Arrange
            var original = EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor);
            original.Id = "665f1c2e9b1d4a3f2c8e7a10";

            // Act
            var dto = EnigmaSettingMapper.ToDto(original);
            var ok = EnigmaSettingMapper.TryToDomain(dto, out var result, out var errors);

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
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Type = null };

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out var result, out _);

            // Assert
            Assert.True(ok);
            Assert.Equal("Enigma", result!.Type);
        }

        [Fact]
        public void TryToDomain_TypeInAnotherCase_IsStoredInTheCanonicalCase()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Type = "enigma" };

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out var result, out _);

            // Assert
            Assert.True(ok);
            Assert.Equal("Enigma", result!.Type);
        }

        [Fact]
        public void TryToDomain_AnotherType_ReturnsValidatorError()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with { Type = "Caesar" };

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out _, out var errors);

            // Assert
            Assert.False(ok);
            Assert.Contains("Type must be 'Enigma'.", errors);
        }

        [Fact]
        public void TryToDomain_MultiCharacterStartingPosition_ReturnsError()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));
            dto.Rotors[0] = dto.Rotors[0] with { StartingPosition = "AB" };

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out var result, out var errors);

            // Assert
            Assert.False(ok);
            Assert.Null(result);
            Assert.Contains(errors, e => e.Contains("starting position"));
        }

        [Fact]
        public void TryToDomain_InvalidRotorMap_ReturnsValidatorError()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor));
            dto.Rotors[0] = dto.Rotors[0] with { Map = "ABC" };

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out _, out var errors);

            // Assert
            Assert.False(ok);
            Assert.Contains(errors, e => e.StartsWith("Rotor 1 map"));
        }

        /// <summary>A setting in the legacy shape: no model, rotors right to left (fast rotor first).</summary>
        private static EnigmaMachineSetting Legacy() => new()
        {
            Name = "Legacy",
            Revision = 4,
            Rotors =
            {
                new RotorSetting { Name = "III", Map = "BDFHJLCPRTXVZNYEIWGAKMUSQO", Notches = "V", StartingPosition = 'C' },
                new RotorSetting { Name = "II", Map = "AJDKSIRUXBLHWTMCQGZNPYFVOE", Notches = "E", StartingPosition = 'B' },
                new RotorSetting { Name = "I", Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ", Notches = "Q", StartingPosition = 'A' },
            },
            Reflector = new ReflectorSetting { Name = "B", Map = "YRUHQSLDPXNGOKMIEBFZCWVJAT" },
        };

        [Fact]
        public void ToDto_LegacySetting_IsUpgradedToCustomLeftToRight()
        {
            // Act
            var dto = EnigmaSettingMapper.ToDto(Legacy());

            // Assert
            Assert.Equal(EnigmaModels.Custom, dto.Model);
            Assert.Equal(new[] { "I", "II", "III" }, dto.Rotors.Select(r => r.Name));
            Assert.Equal(new[] { "A", "B", "C" }, dto.Rotors.Select(r => r.StartingPosition));
            Assert.Equal(4, dto.Revision);
        }

        [Fact]
        public void TryToDomain_WithoutModel_ReadsLegacyOrderAndStoresCustom()
        {
            // Arrange: what an older client sends, rotors fast-first and no model.
            var legacy = Legacy();
            var dto = EnigmaSettingMapper.ToDto(legacy) with { Model = null };
            dto.Rotors.Reverse();

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out var result, out var errors);

            // Assert
            Assert.True(ok, string.Join("; ", errors));
            Assert.Equal(EnigmaModels.Custom, result!.Model);
            Assert.Equal(new[] { "I", "II", "III" }, result.Rotors.Select(r => r.Name));
        }

        [Fact]
        public void TryToDomain_ToDto_RoundTrip_KeepsModelUhrAndReflectorFields()
        {
            // Arrange: an Enigma I with an Uhr (ten cables), and a Zählwerk G with a settable reflector.
            var withUhr = new EnigmaSettingDto(null, new DateOnly(2026, 12, 1), "Enigma", "Uhr", null, null,
                new List<RotorSettingDto> { new("I", "A", null, 0), new("II", "B", null, 1), new("III", "C", null, 2) },
                new ReflectorSettingDto(null, "B"),
                new List<string> { "AD", "CN", "ET", "FL", "GI", "JV", "KZ", "PU", "QY", "WX" },
                EnigmaModels.EnigmaI, new UhrSettingDto(27), 3);
            var g31 = EnigmaCatalog.Find(EnigmaModels.G31)!;
            var withReflector = new EnigmaSettingDto(null, default, "Enigma", "G31", null, null,
                g31.Rotors.Take(3).Select(r => new RotorSettingDto(r.Name, "A", null, 0)).ToList(),
                new ReflectorSettingDto(null, g31.Reflectors[0].Name, "Q", 5, 7),
                null, EnigmaModels.G31);

            // Act
            Assert.True(EnigmaSettingMapper.TryToDomain(withUhr, out var uhrSetting, out var uhrErrors), string.Join("; ", uhrErrors));
            Assert.True(EnigmaSettingMapper.TryToDomain(withReflector, out var gSetting, out var gErrors), string.Join("; ", gErrors));
            var uhrDto = EnigmaSettingMapper.ToDto(uhrSetting!);
            var gDto = EnigmaSettingMapper.ToDto(gSetting!);

            // Assert
            Assert.Equal(EnigmaModels.EnigmaI, uhrDto.Model);
            Assert.Equal(27, uhrDto.Uhr!.Position);
            Assert.Equal(withUhr.Plugboard, uhrDto.Plugboard);
            Assert.Equal(new[] { 0, 1, 2 }, uhrDto.Rotors.Select(r => r.RingSetting));
            Assert.Equal(3, uhrDto.Revision);
            Assert.Equal(("Q", 5, 7), (gDto.Reflector.StartingPosition, gDto.Reflector.Position, gDto.Reflector.RingSetting));
        }

        [Fact]
        public void TryToDomain_UkwD_KeepsItsPairs()
        {
            // Arrange: the GAF key of 11 Mar 1945.
            var pairs = new List<string> { "AV", "BO", "CT", "DM", "EZ", "FN", "GX", "HQ", "IS", "KR", "LU", "PW" };
            var dto = new EnigmaSettingDto(null, default, "Enigma", "Dora", null, null,
                new List<RotorSettingDto> { new("I", "A", null, 0), new("II", "A", null, 0), new("III", "A", null, 0) },
                new ReflectorSettingDto(null, "D", Pairs: pairs), null, EnigmaModels.EnigmaI);

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out var result, out var errors);

            // Assert
            Assert.True(ok, string.Join("; ", errors));
            Assert.Equal(pairs, EnigmaSettingMapper.ToDto(result!).Reflector.Pairs);
        }

        [Fact]
        public void TryToDomain_UnknownModel_ReturnsValidatorError()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor)) with { Model = "Nope" };

            // Act
            var ok = EnigmaSettingMapper.TryToDomain(dto, out _, out var errors);

            // Assert
            Assert.False(ok);
            Assert.Contains(errors, e => e.Contains("not a known Enigma model"));
        }
    }
}
