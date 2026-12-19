using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using conundrum_ui_angular.Server.Models;
using MongoDB.Bson;
using Swashbuckle.AspNetCore.Swagger;
using Microsoft.Extensions.DependencyInjection;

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

        private static IEnumerable<string> ErrorKeys(JsonElement problem)
            => problem.GetProperty("errors").EnumerateObject().Select(e => e.Name);

        [Fact]
        public async Task List_DescribesTheSupportedTypes()
        {
            // Act
            var types = await _client.GetFromJsonAsync<List<CipherTypeDto>>("/api/v2/ciphers");

            // Assert: Caesar isn't listed until the server can handle it.
            Assert.Equal(new CipherTypeDto("Enigma", "Enigma", "cipherEnigma", Reciprocal: true), Assert.Single(types!));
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
            Assert.Equal("BDZGO", string.Concat(body.GetProperty("steps").EnumerateArray().Select(s => s.GetProperty("output").GetString())));
            Assert.Equal("AAF", body.GetProperty("positions").GetString());
            Assert.Equal("EnigmaI", body.GetProperty("model").GetString());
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
            var response = await PostAsync("/api/ciphersettings", $$"""{ "type": "Caesar", {{Machine}} }""");

            // Assert
            var problem = await AssertProblemAsync(HttpStatusCode.BadRequest, response);
            Assert.Contains("'Caesar' is not a supported cipher type", problem.GetProperty("errors").ToString().Replace("\\u0027", "'"));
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
        [InlineData("Caesar")]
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

            // Assert: only the caller's two preset copies are listed
            Assert.Equal(2, list!.Count);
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
            var body = document.Paths["/api/CipherSettings"].Operations[Microsoft.OpenApi.Models.OperationType.Post].RequestBody.Content["application/json"].Schema;
            Assert.Equal("EnigmaSettingDto", Assert.Single(body.OneOf).Reference.Id);
        }
    }
}
