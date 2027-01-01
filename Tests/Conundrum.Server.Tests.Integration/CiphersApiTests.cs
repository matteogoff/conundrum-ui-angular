using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using conundrum_ui_angular.Server.Models;
using MongoDB.Bson;
using MongoDB.Driver;
using Swashbuckle.AspNetCore.Swagger;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.OpenApi;

namespace Conundrum.Server.Tests.Integration
{
    /// <summary>
    /// The cipher type routes, and the JSON contract of settings, sent as raw JSON the way a client does.
    /// </summary>
    public class CiphersApiTests : IClassFixture<ConundrumApiFixture>
    {
        private const string Machine = """
            "date": "2026-12-18", "name": "Raw", "model": "EnigmaI",
            "rotors": [
              { "name": "I", "startingPosition": "A", "ringSetting": 0 },
              { "name": "II", "startingPosition": "A", "ringSetting": 0 },
              { "name": "III", "startingPosition": "A", "ringSetting": 0 }
            ],
            "reflector": { "name": "B" }
            """;

        private const string Caesar = """
            "type": "Caesar", "date": "2026-12-18", "name": "Raw Caesar", "bypassCharacters": " ",
            "map": "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "startingPosition": "A"
            """;

        private const string Vigenere = """
            "type": "Vigenere", "date": "2026-12-20", "name": "Raw Vigenere", "bypassCharacters": " ",
            "variant": "Autokey", "key": "QUEENLY"
            """;

        private readonly ConundrumApiFixture _fixture;
        private readonly string _userId = Guid.NewGuid().ToString();
        private readonly HttpClient _client;

        public CiphersApiTests(ConundrumApiFixture fixture)
        {
            _fixture = fixture;
            _client = fixture.CreateClient(_userId);
        }

        private Task<HttpResponseMessage> PostAsync(string url, string json)
            => _client.PostAsync(url, new StringContent(json, Encoding.UTF8, "application/json"));

        private static async Task<JsonElement> JsonAsync(HttpResponseMessage response)
            => JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;

        private static async Task<JsonElement> AssertProblemAsync(HttpStatusCode status, HttpResponseMessage response)
        {
            Assert.Equal(status, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType!.MediaType);
            return await JsonAsync(response);
        }

        private static string Output(JsonElement body)
            => string.Concat(body.GetProperty("steps").EnumerateArray().Select(s => s.GetProperty("output").GetString()));

        private static IEnumerable<string> ErrorKeys(JsonElement problem)
            => problem.GetProperty("errors").EnumerateObject().Select(e => e.Name);

        [Fact]
        public async Task List_DescribesTheSupportedTypes()
        {
            // Act
            var types = await _client.GetFromJsonAsync<List<CipherTypeDto>>("/api/v2/ciphers");

            // Assert
            Assert.Equal(
                new[]
                {
                    // Simplest first: a client starts a new setting on the first type.
                    new CipherTypeDto("Caesar", "Caesar", "Moves every letter a fixed number of places along the alphabet.", "cipherCaesar", Reciprocal: false),
                    new CipherTypeDto("Vigenere", "Vigenère", "A key word changes the shift with every letter.", "cipherVigenere", Reciprocal: false),
                    new CipherTypeDto("Enigma", "Enigma", "A rotor machine that rewires itself after every key.", "cipherEnigma", Reciprocal: true),
                },
                types);
        }

        [Fact]
        public async Task Catalogs_SayTheSameAboutACipherAsTheTypeList()
        {
            // Arrange
            var types = await _client.GetFromJsonAsync<List<CipherTypeDto>>("/api/v2/ciphers");

            // Act & Assert: a card and the About panel can't disagree
            foreach (var type in types!)
            {
                var about = (await JsonAsync(await _client.GetAsync($"/api/v2/ciphers/{type.Type}/catalog"))).GetProperty("about");
                Assert.Equal(type.Description, about.GetProperty("summary").GetString());
                Assert.True(about.GetProperty("description").GetString()!.Length > type.Description.Length);
            }
        }

        [Fact]
        public async Task Catalog_Enigma_GroupsItsModels()
        {
            // Act
            var catalog = await JsonAsync(await _client.GetAsync("/api/v2/ciphers/enigma/catalog"));

            // Assert
            var first = catalog.GetProperty("models")[0];
            Assert.Equal("EnigmaI", first.GetProperty("id").GetString());
            Assert.Equal("Army and Air Force", first.GetProperty("group").GetString());
            Assert.StartsWith("1930", first.GetProperty("note").GetString());
        }

        [Theory]
        [InlineData("Enigma")]
        [InlineData("enigma")]
        [InlineData("ENIGMA")]
        public async Task TypeRoutes_IgnoreCase(string type)
        {
            // Act
            var catalog = await _client.GetAsync($"/api/v2/ciphers/{type}/catalog");
            var keys = await PostAsync($"/api/v2/ciphers/{type}/keys", $$"""{ "setting": { {{Machine}} }, "input": "AAAAA" }""");

            // Assert
            Assert.Equal(HttpStatusCode.OK, catalog.StatusCode);
            Assert.Equal(HttpStatusCode.OK, keys.StatusCode);
        }

        [Fact]
        public async Task UnknownType_ReturnsAnUncachedProblem()
        {
            // Act
            var catalog = await _client.GetAsync("/api/v2/ciphers/playfair/catalog");
            var keys = await PostAsync("/api/v2/ciphers/playfair/keys", """{ "input": "A" }""");

            // Assert
            Assert.Equal("Unknown cipher type", (await AssertProblemAsync(HttpStatusCode.NotFound, catalog)).GetProperty("title").GetString());
            await AssertProblemAsync(HttpStatusCode.NotFound, keys);
            Assert.Null(catalog.Headers.CacheControl?.MaxAge);
        }

        [Fact]
        public async Task Keys_RawInlineSetting_AnswersTheTextbookVector()
        {
            // Act
            var response = await PostAsync("/api/v2/ciphers/enigma/keys", $$"""{ "setting": { {{Machine}} }, "positions": "AAA", "input": "AAAAA" }""");

            // Assert: the response shape clients depend on
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var body = await JsonAsync(response);
            Assert.Equal("BDZGO", Output(body));
            Assert.Equal("AAF", body.GetProperty("positions").GetString());
            Assert.Equal("EnigmaI", body.GetProperty("model").GetString());
        }

        [Fact]
        public async Task Catalog_Caesar_ListsThePresets()
        {
            // Act
            var catalog = await JsonAsync(await _client.GetAsync("/api/v2/ciphers/caesar/catalog"));

            // Assert: the response shape clients depend on
            var classic = catalog.GetProperty("presets")[0];
            Assert.Equal(new[] { "description", "map", "name", "startingPosition", "step" }, classic.EnumerateObject().Select(p => p.Name).Order());
            Assert.Equal("Classic Caesar", classic.GetProperty("name").GetString());
            Assert.Equal(0, classic.GetProperty("step").GetInt32());
            var multipliers = catalog.GetProperty("multipliers");
            Assert.Equal(12, multipliers.GetArrayLength());
            Assert.Equal(new[] { "map", "multiplier" }, multipliers[0].EnumerateObject().Select(p => p.Name).Order());
        }

        [Fact]
        public async Task Keys_CaesarRawInlineSetting_EncryptsThenDecrypts()
        {
            // Act
            var encrypted = await PostAsync("/api/v2/ciphers/caesar/keys", $$"""{ "setting": { {{Caesar}} }, "direction": "encrypt", "input": "hello world" }""");
            var decrypted = await PostAsync("/api/v2/ciphers/caesar/keys", $$"""{ "setting": { {{Caesar}} }, "position": "A", "direction": "decrypt", "input": "IGOPT CVZUN" }""");

            // Assert: the response shape clients depend on
            Assert.Equal(HttpStatusCode.OK, encrypted.StatusCode);
            Assert.Equal(HttpStatusCode.OK, decrypted.StatusCode);
            var body = await JsonAsync(encrypted);
            Assert.Equal(new[] { "position", "steps" }, body.EnumerateObject().Select(p => p.Name).Order());
            Assert.Equal("K", body.GetProperty("position").GetString());
            Assert.Equal("B", body.GetProperty("steps")[0].GetProperty("position").GetString());
            Assert.Equal("H", body.GetProperty("steps")[0].GetProperty("input").GetString());
            Assert.Equal("IGOPT CVZUN", Output(body));
            Assert.Equal("HELLO WORLD", Output(await JsonAsync(decrypted)));
        }

        [Fact]
        public async Task Keys_CaesarInvalidBody_ReturnsValidationProblem()
        {
            // Arrange
            async Task<IEnumerable<string>> ErrorsAsync(string fields)
                => ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync("/api/v2/ciphers/caesar/keys", $$"""{ "setting": { {{Caesar}} }, "input": "A"{{fields}} }""")));

            // Act & Assert
            Assert.Contains("Direction", await ErrorsAsync(""));
            Assert.Contains("Direction", await ErrorsAsync(""", "direction": "sideways" """));
            Assert.Contains("Position", await ErrorsAsync(""", "direction": "encrypt", "position": "" """));
            Assert.Contains("Position", await ErrorsAsync(""", "direction": "encrypt", "position": "AB" """));
            Assert.Contains("Position", await ErrorsAsync(""", "direction": "encrypt", "position": "1" """));
        }

        [Fact]
        public async Task Keys_EnigmaEmptyReflectorPosition_ReturnsValidationProblem()
        {
            // Arrange: an Enigma K, whose reflector can be set to a position
            const string body = """
                { "setting": { "date": "2026-12-18", "name": "K", "model": "K",
                    "rotors": [ { "name": "I", "startingPosition": "A", "ringSetting": 0 }, { "name": "II", "startingPosition": "A", "ringSetting": 0 }, { "name": "III", "startingPosition": "A", "ringSetting": 0 } ],
                    "reflector": { "name": "UKW" } },
                  "reflectorPosition": "", "input": "A" }
                """;

            // Act
            var response = await PostAsync("/api/v2/ciphers/enigma/keys", body);

            // Assert
            Assert.Contains("ReflectorPosition", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, response)));
        }

        [Fact]
        public async Task Settings_Caesar_IsStoredListedTypedOnAndKeepsItsType()
        {
            // Act: create
            var created = await PostAsync("/api/ciphersettings", $$"""{ {{Caesar}} }""");
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            var id = (await JsonAsync(created)).GetProperty("id").GetString()!;

            // Assert: the stored and the fetched shapes
            var raw = await _fixture.Ciphers.Find(new BsonDocument("_id", ObjectId.Parse(id))).SingleAsync();
            Assert.Contains("Caesar", raw["_t"].AsBsonArray.Select(v => v.AsString));
            Assert.Equal("A", raw["startingPosition"].AsString);
            Assert.Equal(" ", raw["bypassCharacters"][0].AsString);
            var fetched = await JsonAsync(await _client.GetAsync($"/api/ciphersettings/{id}"));
            Assert.Equal(
                new[] { "bypassCharacters", "date", "id", "map", "name", "revision", "startingPosition", "step", "summary", "type" },
                fetched.EnumerateObject().Select(p => p.Name).Order());

            // Assert: it is listed next to the four preset copies
            var list = await JsonAsync(await _client.GetAsync("/api/ciphersettings"));
            Assert.Equal(new[] { "Caesar", "Caesar", "Enigma", "Enigma", "Vigenere" }, list.EnumerateArray().Select(s => s.GetProperty("type").GetString()).Order());

            // Assert: it saves as a Caesar setting, but not as an Enigma
            async Task<HttpResponseMessage> PutAsync(string json) => await _client.PutAsync($"/api/ciphersettings/{id}", new StringContent(json, Encoding.UTF8, "application/json"));
            var asEnigma = await AssertProblemAsync(HttpStatusCode.BadRequest, await PutAsync($$"""{ "type": "Enigma", {{Machine}} }"""));
            Assert.Contains("setting", ErrorKeys(asEnigma));
            var saved = await PutAsync($$"""{ {{Caesar.Replace("\"startingPosition\": \"A\"", "\"startingPosition\": \"Z\"")}}, "revision": 1 }""");
            Assert.Equal(2, (await JsonAsync(saved)).GetProperty("revision").GetInt32());

            // Assert: typing uses the saved setting, only on its own type's route, and api/encrypt refuses it
            var keys = await PostAsync("/api/v2/ciphers/caesar/keys", $$"""{ "cipherSettingId": "{{id}}", "revision": 2, "direction": "encrypt", "input": "HELLO" }""");
            Assert.Equal("HFNOS", Output(await JsonAsync(keys)));
            var stale = await PostAsync("/api/v2/ciphers/caesar/keys", $$"""{ "cipherSettingId": "{{id}}", "revision": 1, "direction": "encrypt", "input": "HELLO" }""");
            await AssertProblemAsync(HttpStatusCode.Conflict, stale);
            var enigmaKeys = await PostAsync("/api/v2/ciphers/enigma/keys", $$"""{ "cipherSettingId": "{{id}}", "input": "A" }""");
            Assert.Contains("cipherSettingId", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, enigmaKeys)));
            var encrypt = await PostAsync("/api/encrypt", $$"""{ "cipherSettingId": "{{id}}", "input": "A" }""");
            Assert.Contains("cipherSettingId", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, encrypt)));
        }

        [Fact]
        public async Task Settings_CaesarStep_IsStored_AndADocumentWithoutOneMovesOnByOne()
        {
            // Arrange
            var body = Caesar.Replace("\"startingPosition\": \"A\"", "\"startingPosition\": \"D\", \"step\": 0");
            var created = await JsonAsync(await PostAsync("/api/ciphersettings", $$"""{ {{body}} }"""));
            var id = created.GetProperty("id").GetString()!;
            var document = new BsonDocument("_id", ObjectId.Parse(id));
            async Task<string> TypeAsync(string direction, string input) => Output(await JsonAsync(
                await PostAsync("/api/v2/ciphers/caesar/keys", $$"""{ "cipherSettingId": "{{id}}", "direction": "{{direction}}", "input": "{{input}}" }""")));

            // Act & Assert: the classic cipher, there and back
            Assert.Equal(0, (await _fixture.Ciphers.Find(document).SingleAsync())["step"].AsInt32);
            Assert.Equal("DWWDFN", await TypeAsync("encrypt", "ATTACK"));
            Assert.Equal("ATTACK", await TypeAsync("decrypt", "DWWDFN"));

            // Act & Assert: a document from before there was a step. From D the shifts are 4, 5, 6, 7 and 8.
            await _fixture.Ciphers.UpdateOneAsync(document, new BsonDocument("$unset", new BsonDocument("step", "")));
            Assert.Equal(1, (await JsonAsync(await _client.GetAsync($"/api/ciphersettings/{id}"))).GetProperty("step").GetInt32());
            Assert.Equal("LJRSW", await TypeAsync("encrypt", "HELLO"));
        }

        [Fact]
        public async Task Settings_CaesarInvalidOrIncomplete_ReturnsValidationProblem()
        {
            // Act
            var invalid = await PostAsync("/api/ciphersettings", $$"""{ {{Caesar.Replace("XYZ", "XYY")}} }""");
            var badStep = await PostAsync("/api/ciphersettings", $$"""{ {{Caesar}}, "step": 26 }""");
            var incomplete = await PostAsync("/api/ciphersettings", """{ "type": "Caesar", "date": "2026-12-18", "name": "No map" }""");

            // Assert
            Assert.Contains("setting", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, invalid)));
            Assert.Contains("setting", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, badStep)));
            await AssertProblemAsync(HttpStatusCode.BadRequest, incomplete);
        }

        [Fact]
        public async Task Catalog_Vigenere_ListsTheVariants()
        {
            // Act
            var catalog = await JsonAsync(await _client.GetAsync("/api/v2/ciphers/vigenere/catalog"));

            // Assert: the response shape clients depend on
            Assert.Equal(40, catalog.GetProperty("maxKeyLength").GetInt32());
            var variants = catalog.GetProperty("variants");
            Assert.Equal(
                new[] { "Vigenere", "Gronsfeld", "Beaufort", "VariantBeaufort", "Autokey", "Porta", "QuagmireIII" },
                variants.EnumerateArray().Select(v => v.GetProperty("id").GetString()));
            Assert.Equal(
                new[] { "description", "exampleAlphabet", "exampleKey", "id", "keyCharacters", "name", "reciprocal" },
                variants[0].EnumerateObject().Select(p => p.Name).Order());

            // Only a variant with a mixed alphabet has one to start from.
            Assert.Equal(JsonValueKind.Null, variants[0].GetProperty("exampleAlphabet").ValueKind);
            Assert.Equal("KRYPTOSABCDEFGHIJLMNQUVWXZ", variants[6].GetProperty("exampleAlphabet").GetString());
        }

        [Fact]
        public async Task Settings_VigenereWithAMixedAlphabet_IsStoredAndReadsKryptos()
        {
            // Act: create
            var created = await PostAsync("/api/ciphersettings", """
                {
                  "type": "Vigenere", "date": "2026-12-23", "name": "Kryptos K1", "bypassCharacters": " ",
                  "variant": "QuagmireIII", "key": "PALIMPSEST", "alphabet": "KRYPTOSABCDEFGHIJLMNQUVWXZ"
                }
                """);
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            var id = (await JsonAsync(created)).GetProperty("id").GetString()!;

            // Assert: the stored and the fetched alphabet
            var raw = await _fixture.Ciphers.Find(new BsonDocument("_id", ObjectId.Parse(id))).SingleAsync();
            Assert.Equal("KRYPTOSABCDEFGHIJLMNQUVWXZ", raw["alphabet"].AsString);
            var fetched = await JsonAsync(await _client.GetAsync($"/api/ciphersettings/{id}"));
            Assert.Equal("KRYPTOSABCDEFGHIJLMNQUVWXZ", fetched.GetProperty("alphabet").GetString());

            // Act & Assert: the first panel of the sculpture, in two requests that carry the key on
            async Task<JsonElement> ReadAsync(string rest) => await JsonAsync(
                await PostAsync("/api/v2/ciphers/vigenere/keys", $$"""{ "cipherSettingId": "{{id}}", "revision": 1, "direction": "decrypt", {{rest}} }"""));
            var first = await ReadAsync(""" "input": "EMUFPHZLRFAXYUSDJKZLDKRNSHGNFIVJ" """);
            var rest = await ReadAsync($$""" "upcomingKey": "{{first.GetProperty("upcomingKey").GetString()}}", "input": "YQTQUXQBQVYUVLLTREVJYQTMKYRDMFD" """);
            Assert.Equal("BETWEENSUBTLESHADINGANDTHEABSENCEOFLIGHTLIESTHENUANCEOFIQLUSION", Output(first) + Output(rest));

            // Assert: the alphabet is checked like the rest of the setting
            async Task<IEnumerable<string>> SaveAsync(string variant, string alphabet) => ErrorKeys(await AssertProblemAsync(
                HttpStatusCode.BadRequest,
                await PostAsync("/api/ciphersettings", $$"""{ "type": "Vigenere", "date": "2026-12-23", "name": "Bad", "variant": "{{variant}}", "key": "KEY", "alphabet": {{alphabet}} }""")));
            Assert.Contains("setting", await SaveAsync("QuagmireIII", "null"));
            Assert.Contains("setting", await SaveAsync("QuagmireIII", "\"KRYPTOS\""));
            Assert.Contains("setting", await SaveAsync("Vigenere", "\"KRYPTOSABCDEFGHIJLMNQUVWXZ\""));
        }

        [Fact]
        public async Task Settings_VigenereStoredBeforeThereWasAnAlphabet_StillWorks()
        {
            // Arrange: a document as it was first written, with no alphabet element at all
            var id = (await JsonAsync(await PostAsync("/api/ciphersettings", $$"""{ {{Vigenere}} }"""))).GetProperty("id").GetString()!;
            var document = new BsonDocument("_id", ObjectId.Parse(id));
            await _fixture.Ciphers.UpdateOneAsync(document, new BsonDocument("$unset", new BsonDocument("alphabet", "")));
            Assert.False((await _fixture.Ciphers.Find(document).SingleAsync()).Contains("alphabet"));

            // Act
            var fetched = await JsonAsync(await _client.GetAsync($"/api/ciphersettings/{id}"));
            var typed = await JsonAsync(await PostAsync("/api/v2/ciphers/vigenere/keys", $$"""{ "cipherSettingId": "{{id}}", "direction": "encrypt", "input": "attack at dawn" }"""));

            // Assert
            Assert.Equal(JsonValueKind.Null, fetched.GetProperty("alphabet").ValueKind);
            Assert.Equal("QNXEPV YT WTWP", Output(typed));
        }

        [Fact]
        public async Task Settings_Vigenere_IsStoredAndTypedOnInBothDirections()
        {
            // Act: create
            var created = await PostAsync("/api/ciphersettings", $$"""{ {{Vigenere}} }""");
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            var id = (await JsonAsync(created)).GetProperty("id").GetString()!;

            // Assert: the stored and the fetched shapes
            var raw = await _fixture.Ciphers.Find(new BsonDocument("_id", ObjectId.Parse(id))).SingleAsync();
            Assert.Contains("Vigenere", raw["_t"].AsBsonArray.Select(v => v.AsString));
            Assert.Equal("Autokey", raw["variant"].AsString);
            Assert.Equal("QUEENLY", raw["key"].AsString);
            Assert.True(raw["alphabet"].IsBsonNull);
            var fetched = await JsonAsync(await _client.GetAsync($"/api/ciphersettings/{id}"));
            Assert.Equal(
                new[] { "alphabet", "bypassCharacters", "date", "id", "key", "name", "revision", "summary", "type", "variant" },
                fetched.EnumerateObject().Select(p => p.Name).Order());

            // Act & Assert: encrypt in one go, then decrypt in two requests that carry the key on
            async Task<JsonElement> TypeAsync(string rest) => await JsonAsync(
                await PostAsync("/api/v2/ciphers/vigenere/keys", $$"""{ "cipherSettingId": "{{id}}", "revision": 1, {{rest}} }"""));
            var encrypted = await TypeAsync("""  "direction": "encrypt", "input": "attack at dawn" """);
            Assert.Equal(new[] { "steps", "upcomingKey" }, encrypted.EnumerateObject().Select(p => p.Name).Order());
            Assert.Equal(new[] { "input", "output", "upcomingKey" }, encrypted.GetProperty("steps")[0].EnumerateObject().Select(p => p.Name).Order());
            Assert.Equal("QNXEPV YT WTWP", Output(encrypted));
            var first = await TypeAsync(""" "direction": "decrypt", "input": "QNXEPV" """);
            var rest = await TypeAsync($$""" "direction": "decrypt", "upcomingKey": "{{first.GetProperty("upcomingKey").GetString()}}", "input": " YT WTWP" """);
            Assert.Equal("ATTACK AT DAWN", Output(first) + Output(rest));

            // Assert: a second user can't see it or type on it
            var other = _fixture.CreateClient(Guid.NewGuid().ToString());
            Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/ciphersettings/{id}")).StatusCode);
            var theirs = await other.PostAsync("/api/v2/ciphers/vigenere/keys", new StringContent($$"""{ "cipherSettingId": "{{id}}", "direction": "encrypt", "input": "A" }""", Encoding.UTF8, "application/json"));
            await AssertProblemAsync(HttpStatusCode.NotFound, theirs);
        }

        [Fact]
        public async Task Vigenere_InvalidSettingOrBody_ReturnsValidationProblem()
        {
            // Arrange
            async Task<IEnumerable<string>> ErrorsAsync(string fields)
                => ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync("/api/v2/ciphers/vigenere/keys", $$"""{ "setting": { {{Vigenere}} }, "input": "A"{{fields}} }""")));

            // Act & Assert
            Assert.Contains("setting", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync("/api/ciphersettings", $$"""{ {{Vigenere.Replace("Autokey", "Gronsfeld")}} }"""))));
            Assert.Contains("Direction", await ErrorsAsync(""));
            Assert.Contains("UpcomingKey", await ErrorsAsync(""", "direction": "encrypt", "upcomingKey": "" """));
            Assert.Contains("UpcomingKey", await ErrorsAsync($$""", "direction": "encrypt", "upcomingKey": "{{new string('A', 41)}}" """));
            Assert.Contains("upcomingKey", await ErrorsAsync(""", "direction": "encrypt", "upcomingKey": "31415" """));
        }

        [Fact]
        public async Task Keys_InvalidBody_ReturnsValidationProblem()
        {
            // Arrange
            const string url = "/api/v2/ciphers/enigma/keys";
            var tooLong = new string('A', EnigmaKeysRequest.MaxInput + 1);

            // Act & Assert: the rules on the request class still apply, though the controller reads the body itself
            Assert.Contains("Input", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, $$"""{ "setting": { {{Machine}} }, "input": "{{tooLong}}" }"""))));
            Assert.Contains("Positions", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, $$"""{ "setting": { {{Machine}} }, "positions": "A1A", "input": "A" }"""))));
            Assert.Contains("$.revision", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, """{ "revision": "x", "input": "A" }"""))));
            Assert.Contains("setting", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, """{ "input": "A" }"""))));
            await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, "null"));
            await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, "{"));
            await AssertProblemAsync(HttpStatusCode.BadRequest, await PostAsync(url, ""));
        }

        [Fact]
        public async Task Keys_InlineSettingOfAnotherType_ReturnsValidationProblem()
        {
            // Act
            var response = await PostAsync("/api/v2/ciphers/enigma/keys", $$"""{ "setting": { "type": "Caesar", {{Machine}} }, "input": "A" }""");

            // Assert
            Assert.Contains("setting", ErrorKeys(await AssertProblemAsync(HttpStatusCode.BadRequest, response)));
        }

        [Theory]
        [InlineData("""{ "type": "Enigma", {0} }""")]
        [InlineData("""{ {0}, "type": "Enigma" }""")]
        [InlineData("""{ {0} }""")]
        public async Task Settings_TypeAnywhereOrMissing_IsStoredAsEnigma(string template)
        {
            // Act
            var created = await PostAsync("/api/ciphersettings", template.Replace("{0}", Machine));

            // Assert: the fields an existing client reads are all still there
            Assert.Equal(HttpStatusCode.Created, created.StatusCode);
            var id = (await JsonAsync(created)).GetProperty("id").GetString();
            var fetched = await JsonAsync(await _client.GetAsync($"/api/ciphersettings/{id}"));
            Assert.Equal(
                new[] { "bypassCharacters", "date", "id", "model", "name", "plugboard", "reflector", "revision", "rotors", "summary", "type", "uhr" },
                fetched.EnumerateObject().Select(p => p.Name).Order());
            Assert.Equal("Enigma", fetched.GetProperty("type").GetString());
        }

        [Fact]
        public async Task Settings_UnsupportedType_ReturnsValidationProblem()
        {
            // Act
            var response = await PostAsync("/api/ciphersettings", $$"""{ "type": "Playfair", {{Machine}} }""");

            // Assert
            var problem = await AssertProblemAsync(HttpStatusCode.BadRequest, response);
            Assert.Contains("'Playfair' is not a supported cipher type", problem.GetProperty("errors").ToString().Replace("\\u0027", "'"));
        }

        [Fact]
        public async Task Settings_WithoutAName_ReturnsValidationProblem()
        {
            // Act
            var response = await PostAsync("/api/ciphersettings", $$"""{ {{Machine.Replace("\"name\": \"Raw\",", "")}} }""");

            // Assert
            await AssertProblemAsync(HttpStatusCode.BadRequest, response);
        }

        [Theory]
        [InlineData("Playfair")]
        [InlineData("Ceasar")]
        public async Task Settings_StoredDocumentOfAnUnsupportedType_IsHidden(string type)
        {
            // Arrange: "Ceasar" is how the type was spelled before it was renamed, and no class maps it any more.
            var id = ObjectId.GenerateNewId();
            await _fixture.Ciphers.InsertOneAsync(new BsonDocument
            {
                { "_id", id },
                { "_t", new BsonArray { "CipherSetting", type } },
                { "type", type },
                { "name", "Other" },
                { "ownerUserId", _userId },
            });

            // Act
            var list = await _client.GetFromJsonAsync<List<EnigmaSettingDto>>("/api/ciphersettings");
            var get = await _client.GetAsync($"/api/ciphersettings/{id}");
            var keys = await PostAsync("/api/v2/ciphers/enigma/keys", $$"""{ "cipherSettingId": "{{id}}", "input": "A" }""");

            // Assert: only the caller's four preset copies are listed
            Assert.Equal(4, list!.Count);
            Assert.Equal(HttpStatusCode.NotFound, get.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, keys.StatusCode);
        }

        [Fact]
        public void Swagger_DescribesSettingsAsOneOfTheSupportedTypes()
        {
            // Act
            using var scope = _fixture.Factory.Services.CreateScope();
            var document = scope.ServiceProvider.GetRequiredService<ISwaggerProvider>().GetSwagger("v1");

            // Assert
            var body = document.Paths["/api/CipherSettings"].Operations?[HttpMethod.Post].RequestBody?.Content?["application/json"].Schema;
            Assert.NotNull(body?.OneOf);
            Assert.Equal(new[] { "CaesarSettingDto", "VigenereSettingDto", "EnigmaSettingDto" }, body.OneOf.Select(s => Assert.IsType<OpenApiSchemaReference>(s).Reference.Id));
        }
    }
}
