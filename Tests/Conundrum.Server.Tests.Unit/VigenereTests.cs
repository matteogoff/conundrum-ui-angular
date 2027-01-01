using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Vigenere;
using conundrum_ui_angular.Server.Models;
using Microsoft.Extensions.Logging.Abstractions;

namespace Conundrum.Server.Tests.Unit
{
    public class VigenereCatalogProviderTests
    {
        [Fact]
        public void GetCatalog_EveryExampleKeyMakesAValidSetting()
        {
            // Act
            var catalog = Assert.IsType<VigenereCatalogDto>(new VigenereCatalogProvider().GetCatalog());

            // Assert
            Assert.Equal(40, catalog.MaxKeyLength);
            Assert.Equal(new[] { "Beaufort", "Porta" }, catalog.Variants.Where(v => v.Reciprocal).Select(v => v.Id));
            Assert.Contains(catalog.Variants, v => v is { Id: "Gronsfeld", KeyCharacters: "0123456789" });
            Assert.Equal(new[] { "QuagmireIII" }, catalog.Variants.Where(v => v.ExampleAlphabet != null).Select(v => v.Id));
            Assert.All(catalog.Variants, v =>
            {
                var dto = new VigenereSettingDto(null, default, null, v.Name, v.Description, null, v.Id, v.ExampleKey, Alphabet: v.ExampleAlphabet);
                Assert.True(VigenereSettingMapper.TryToDomain(dto, out _, out var errors), string.Join(" ", errors));
            });
        }
    }

    public class VigenereSettingMapperTests
    {
        private const string Kryptos = "KRYPTOSABCDEFGHIJLMNQUVWXZ";

        private static VigenereSettingDto Dto() => new("665f1c2e9b1d4a3f2c8e7a10", new DateOnly(2026, 12, 20), "Vigenere", "Dawn", "A summary", " -", "Autokey", "QUEENLY", 4);

        private static VigenereSettingDto Mixed() => Dto() with { Variant = "QuagmireIII", Key = "PALIMPSEST", Alphabet = Kryptos };

        [Fact]
        public void RoundTrip_KeepsEveryField()
        {
            // Act
            Assert.True(VigenereSettingMapper.TryToDomain(Dto(), out var setting, out var errors));

            // Assert
            Assert.Empty(errors);
            Assert.Equal(new[] { ' ', '-' }, setting.BypassCharacters);
            Assert.Equal(Dto(), VigenereSettingMapper.ToDto(setting));
        }

        [Fact]
        public void RoundTrip_KeepsTheAlphabetOfAVariantThatHasOne()
        {
            // Act
            Assert.True(VigenereSettingMapper.TryToDomain(Mixed(), out var setting, out _));

            // Assert
            Assert.Equal(Kryptos, setting.Alphabet);
            Assert.Equal(Mixed(), VigenereSettingMapper.ToDto(setting));
        }

        [Fact]
        public void TryToDomain_AnEmptyAlphabet_IsNone()
        {
            // Act
            Assert.True(VigenereSettingMapper.TryToDomain(Dto() with { Alphabet = "" }, out var setting, out _));

            // Assert: what is stored says the same thing one way, not two.
            Assert.Null(setting.Alphabet);
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("vigenere")]
        public void TryToDomain_StoresTheCanonicalType(string? type)
        {
            // Act
            Assert.True(VigenereSettingMapper.TryToDomain(Dto() with { Type = type, BypassCharacters = null, Revision = null }, out var setting, out _));

            // Assert
            Assert.Equal("Vigenere", setting.Type);
            Assert.Empty(setting.BypassCharacters);
            Assert.Equal(1, setting.Revision);
        }

        public static TheoryData<VigenereSettingDto, string> Invalid => new()
        {
            { Dto() with { Type = "Caesar" }, "Type must be" },
            { Dto() with { Name = " " }, "Name is required" },
            { Dto() with { Variant = "Quagmire" }, "Unknown variant" },
            { Dto() with { Variant = null! }, "Unknown variant" },
            { Dto() with { Key = "" }, "Key must have" },
            { Dto() with { Key = null! }, "Key must have" },
            { Dto() with { Key = "31415" }, "Key must contain" },
            { Dto() with { BypassCharacters = " X" }, "Bypass characters must not" },
            { Dto() with { Alphabet = Kryptos }, "The Autokey variant has no alphabet" },
            { Mixed() with { Alphabet = null }, "Alphabet must contain each letter" },
            { Mixed() with { Alphabet = "kryptosabcdefghijlmnquvwxz" }, "Alphabet must contain each letter" },
            { Mixed() with { Alphabet = "KRYPTOS" }, "Alphabet must contain each letter" },
        };

        [Theory]
        [MemberData(nameof(Invalid))]
        public void TryToDomain_InvalidSetting_ReturnsTheValidatorsError(VigenereSettingDto dto, string error)
        {
            // Act & Assert
            Assert.False(VigenereSettingMapper.TryToDomain(dto, out var setting, out var errors));
            Assert.Null(setting);
            Assert.StartsWith(error, Assert.Single(errors));
        }
    }

    public class VigenereKeysHandlerTests
    {
        private const string UserA = "user-a";
        private const string UserB = "user-b";
        private static readonly DateTimeOffset Now = new(2026, 12, 20, 15, 30, 0, TimeSpan.Zero);

        private readonly InMemoryCipherSettingsRepository _repository = new();

        private static VigenereSettingDto Setting(string variant = "Vigenere", string key = "LEMON", string? alphabet = null)
            => new(null, default, "Vigenere", "Dawn", null, " ", variant, key, Alphabet: alphabet);

        private Task<CipherKeysResult> PressAsync(VigenereKeysRequest request)
            => new VigenereKeysHandler(_repository, TestCiphers.Mapper, new FakeCurrentUser(UserA), new FixedTimeProvider(Now), NullLogger<VigenereKeysHandler>.Instance)
                .PressAsync(request, CancellationToken.None);

        private static VigenereKeysResponse Response(CipherKeysResult result)
            => Assert.IsType<VigenereKeysResponse>(Assert.IsType<CipherKeysResult.Pressed>(result).Response);

        private static string Output(VigenereKeysResponse response) => string.Concat(response.Steps.Select(s => s.Output));

        private static void AssertInvalid(CipherKeysResult result, string field)
            => Assert.Equal(field, Assert.IsType<CipherKeysResult.Invalid>(result).Field);

        private async Task<CipherSetting> SeedAsync(string ownerUserId)
        {
            Assert.True(VigenereSettingMapper.TryToDomain(Setting(), out var setting, out _));
            setting.OwnerUserId = ownerUserId;
            return await _repository.CreateAsync(setting);
        }

        [Theory]
        [InlineData("Vigenere", "LEMON", null, "attack at dawn", "LXFOPV EF RNHR")]
        [InlineData("Beaufort", "FORTIFICATION", null, "defend the east", "CKMPVC PVW PIWU")]
        [InlineData("Autokey", "QUEENLY", null, "attack at dawn", "QNXEPV YT WTWP")]
        [InlineData("Porta", "PORTA", null, "encipherment is reciprocal", "YGXRCOYJVRGM QJ EYWQGEHWVU")]
        [InlineData("QuagmireIII", "PALIMPSEST", "KRYPTOSABCDEFGHIJLMNQUVWXZ", "between subtle shading", "EMUFPHZ LRFAXY USDJKZL")]
        public async Task Press_InlineSetting_MatchesTheVectorInBothDirections(string variant, string key, string? alphabet, string plaintext, string ciphertext)
        {
            // Act
            var encrypted = Response(await PressAsync(new VigenereKeysRequest { Setting = Setting(variant, key, alphabet), Direction = "encrypt", Input = plaintext }));
            var decrypted = Response(await PressAsync(new VigenereKeysRequest { Setting = Setting(variant, key, alphabet), Direction = "decrypt", Input = ciphertext.ToLowerInvariant() }));

            // Assert
            Assert.Equal(ciphertext, Output(encrypted));
            Assert.Equal(plaintext.ToUpperInvariant(), Output(decrypted));
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Press_ReportsTheUpcomingKeyAfterEachLetter()
        {
            // Act
            var body = Response(await PressAsync(new VigenereKeysRequest { Setting = Setting("Autokey", "KILT"), Direction = "encrypt", Input = "ME ET" }));

            // Assert: the message follows the key, and the space uses up nothing.
            Assert.Equal(new[] { "ILTM", "LTME", "LTME", "TMEE", "MEET" }, body.Steps.Select(s => s.UpcomingKey));
            Assert.Equal("MEET", body.UpcomingKey);
        }

        [Theory]
        [InlineData("Vigenere", "encrypt", "ATTACKATDAWN", "LXFOPVEFRNHR")]
        [InlineData("Autokey", "encrypt", "ATTACKATDAWN", "LXFOPKTMDCGN")]
        [InlineData("Autokey", "decrypt", "LXFOPKTMDCGN", "ATTACKATDAWN")]
        public async Task Press_SplitIntoBatches_GivesTheSameOutputAsOneBatch(string variant, string direction, string input, string output)
        {
            // Act: carry the returned key into the next batch, as a client does.
            var first = Response(await PressAsync(new VigenereKeysRequest { Setting = Setting(variant), Direction = direction, Input = input[..7] }));
            var second = Response(await PressAsync(new VigenereKeysRequest { Setting = Setting(variant), Direction = direction, UpcomingKey = first.UpcomingKey.ToLowerInvariant(), Input = input[7..] }));

            // Assert
            Assert.Equal(output, Output(first) + Output(second));
        }

        [Fact]
        public async Task Press_NoInput_ReportsTheWholeKey()
        {
            // Act
            var body = Response(await PressAsync(new VigenereKeysRequest { Setting = Setting(), Direction = "encrypt", Input = "" }));

            // Assert
            Assert.Empty(body.Steps);
            Assert.Equal("LEMON", body.UpcomingKey);
        }

        [Fact]
        public async Task Press_StoredSetting_RecordsTodayAndLeavesTheSettingAlone()
        {
            // Arrange
            var stored = await SeedAsync(UserA);

            // Act
            var body = Response(await PressAsync(new VigenereKeysRequest { CipherSettingId = stored.Id, Revision = 1, Direction = "encrypt", UpcomingKey = "MONLE", Input = "T" }));

            // Assert
            Assert.Equal("F", Output(body));
            var saved = Assert.IsType<VigenereMachineSetting>(_repository.All.Single());
            Assert.Equal(new DateOnly(2026, 12, 20), saved.Date);
            Assert.Equal("LEMON", saved.Key);
            Assert.Equal(1, saved.Revision);
        }

        [Fact]
        public async Task Press_StoredSettingThatCannotBeUsed_IsReported()
        {
            // Arrange
            var mine = await SeedAsync(UserA);
            var theirs = await SeedAsync(UserB);
            var caesar = await _repository.CreateAsync(new CaesarMachineSetting { Name = "Caesar", OwnerUserId = UserA });
            var broken = await _repository.CreateAsync(new VigenereMachineSetting { Name = "No key", OwnerUserId = UserA });
            VigenereKeysRequest On(string? id, int? revision = null) => new() { CipherSettingId = id, Revision = revision, Direction = "encrypt", Input = "A" };

            // Act & Assert
            Assert.Equal(1, Assert.IsType<CipherKeysResult.StaleRevision>(await PressAsync(On(mine.Id, 2))).CurrentRevision);
            Assert.IsType<CipherKeysResult.SettingNotFound>(await PressAsync(On(theirs.Id)));
            AssertInvalid(await PressAsync(On(caesar.Id)), "cipherSettingId");
            AssertInvalid(await PressAsync(On(broken.Id)), "setting");
            Assert.Equal(0, _repository.TouchWrites);
        }

        [Fact]
        public async Task Press_InvalidSettingKeyOrInput_IsInvalid()
        {
            // Act & Assert
            AssertInvalid(await PressAsync(new VigenereKeysRequest { Setting = Setting(key: ""), Direction = "encrypt", Input = "A" }), "setting");
            AssertInvalid(await PressAsync(new VigenereKeysRequest { Setting = Setting("Gronsfeld", "31415"), Direction = "encrypt", UpcomingKey = "LEMON", Input = "A" }), "upcomingKey");
            AssertInvalid(await PressAsync(new VigenereKeysRequest { Setting = Setting(), Direction = "encrypt", Input = "HI!" }), "input");
            AssertInvalid(await PressAsync(new VigenereKeysRequest { Setting = Setting(), Direction = "decrypt", Input = "HI!" }), "input");
        }
    }
}
