using System.Text.Json;
using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Models;

namespace Conundrum.Server.Tests.Unit
{
    public class CipherTypeRegistryTests
    {
        [Theory]
        [InlineData("Enigma", "Enigma")]
        [InlineData("enigma", "Enigma")]
        [InlineData("ENIGMA", "Enigma")]
        [InlineData("caesar", "Caesar")]
        [InlineData("vigenere", "Vigenere")]
        public void TryFind_AnyCase_ReturnsTheCanonicalType(string type, string expected)
        {
            // Act & Assert
            Assert.True(TestCiphers.Types.TryFind(type, out var descriptor));
            Assert.Equal(expected, descriptor.Type);
        }

        [Theory]
        [InlineData("Playfair")]
        [InlineData("")]
        [InlineData(null)]
        public void TryFind_UnknownType_ReturnsFalse(string? type)
        {
            // Act & Assert
            Assert.False(TestCiphers.Types.TryFind(type, out _));
        }

        [Fact]
        public void Constructor_TypeRegisteredTwice_Throws()
        {
            // Arrange
            Assert.True(TestCiphers.Types.TryFind("Enigma", out var enigma));

            // Act & Assert
            Assert.Throws<InvalidOperationException>(() => new CipherTypeRegistry(new[] { enigma, enigma with { Type = "ENIGMA" } }));
        }
    }

    public class CipherSettingMapperTests
    {
        private sealed class OtherSetting : CipherSetting
        {
        }

        [Fact]
        public void ToDto_PicksTheMapperByClass()
        {
            // Act & Assert
            Assert.IsType<EnigmaSettingDto>(TestCiphers.Mapper.ToDto(new EnigmaMachineSetting()));
            Assert.IsType<CaesarSettingDto>(TestCiphers.Mapper.ToDto(new CaesarMachineSetting()));
            Assert.IsType<VigenereSettingDto>(TestCiphers.Mapper.ToDto(new VigenereMachineSetting()));
        }

        [Fact]
        public void ToDto_SettingOfAnUnregisteredType_Throws()
        {
            // Act & Assert
            Assert.Throws<InvalidOperationException>(() => TestCiphers.Mapper.ToDto(new OtherSetting()));
        }
    }

    public class EnigmaCatalogProviderTests
    {
        [Fact]
        public void GetCatalog_ListsEveryCoreModelWithReferenceTables()
        {
            // Act
            var catalog = Assert.IsType<EnigmaCatalogDto>(new EnigmaCatalogProvider().GetCatalog());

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
    }

    public class CipherSettingDtoConverterTests
    {
        /// <summary>A made-up type, to prove the converter follows the registry rather than knowing Enigma.</summary>
        private record OtherSettingDto(string? Id, DateOnly Date, string? Type, string Name, string? Summary, string? BypassCharacters, int? Revision, int Shift)
            : CipherSettingDto(Id, Date, Type, Name, Summary, BypassCharacters, Revision);

        private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
        {
            Converters =
            {
                new CipherSettingDtoConverter(new CipherTypeRegistry(new[]
                {
                    TestCiphers.Types.Types.Single(t => t.Type == "Enigma"),
                    new CipherTypeDescriptor("Other", "Other", "A made-up cipher.", "cipherOther", false, typeof(CaesarMachineSetting), typeof(OtherSettingDto)),
                })),
            },
        };

        private static CipherSettingDto? Read(string json) => JsonSerializer.Deserialize<CipherSettingDto>(json, Options);

        [Theory]
        [InlineData("""{ "type": "Other", "name": "X", "shift": 3 }""")]
        [InlineData("""{ "name": "X", "shift": 3, "type": "other" }""")]
        [InlineData("""{ "name": "X", "shift": 3, "Type": "OTHER" }""")]
        public void Read_PicksTheTypesRecord_WhereverTheTypeIs(string json)
        {
            // Act & Assert
            Assert.Equal(3, Assert.IsType<OtherSettingDto>(Read(json)).Shift);
        }

        [Theory]
        [InlineData("""{ "name": "X", "model": "EnigmaI" }""")]
        [InlineData("""{ "type": null, "name": "X", "model": "EnigmaI" }""")]
        [InlineData("""{ "type": "", "name": "X", "model": "EnigmaI" }""")]
        public void Read_WithoutAType_IsEnigma(string json)
        {
            // Act & Assert
            Assert.Equal("EnigmaI", Assert.IsType<EnigmaSettingDto>(Read(json)).Model);
        }

        [Theory]
        [InlineData("""{ "type": "Playfair", "name": "X" }""")]
        [InlineData("""{ "type": 5, "name": "X" }""")]
        [InlineData("[]")]
        public void Read_UnknownTypeOrNotASetting_ThrowsJsonException(string json)
        {
            // Act & Assert
            Assert.Throws<JsonException>(() => Read(json));
        }

        [Fact]
        public void Write_IncludesTheTypesOwnFields()
        {
            // Arrange
            CipherSettingDto dto = new OtherSettingDto("1", new DateOnly(2026, 12, 18), "Other", "X", null, null, 2, 7);

            // Act: as a list, the way the settings endpoint answers
            using var json = JsonDocument.Parse(JsonSerializer.Serialize<IEnumerable<CipherSettingDto>>(new[] { dto }, Options));

            // Assert
            var written = json.RootElement[0];
            Assert.Equal("Other", written.GetProperty("type").GetString());
            Assert.Equal(7, written.GetProperty("shift").GetInt32());
            Assert.Equal(2, written.GetProperty("revision").GetInt32());
        }
    }
}
