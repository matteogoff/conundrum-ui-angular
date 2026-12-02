using System.Net;
using System.Net.Http.Json;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using MongoDB.Bson;
using MongoDB.Driver;
using Testcontainers.MongoDb;

namespace Conundrum.Server.Tests.Integration
{
    /// <summary>
    /// Hosts the API against a throwaway MongoDB container. Requires Docker.
    /// </summary>
    public sealed class ConundrumApiFixture : IAsyncLifetime
    {
        private readonly MongoDbContainer _mongo = new MongoDbBuilder().WithImage("mongo:7").Build();

        public const string DatabaseName = "conundrum-tests";

        public WebApplicationFactory<Program> Factory { get; private set; } = null!;

        public IMongoDatabase Database { get; private set; } = null!;

        public async Task InitializeAsync()
        {
            await _mongo.StartAsync();
            var connectionString = _mongo.GetConnectionString();
            Database = new MongoClient(connectionString).GetDatabase(DatabaseName);
            Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment("Testing");
                builder.UseSetting("VaultUri", string.Empty);
                builder.UseSetting("ConnectionStrings:ConundrumDBConnection", connectionString);
                builder.UseSetting("Mongo:DatabaseName", DatabaseName);
            });
        }

        public async Task DisposeAsync()
        {
            await Factory.DisposeAsync();
            await _mongo.DisposeAsync();
        }
    }

    public class CipherSettingsApiTests : IClassFixture<ConundrumApiFixture>
    {
        private readonly ConundrumApiFixture _fixture;
        private readonly HttpClient _client;

        public CipherSettingsApiTests(ConundrumApiFixture fixture)
        {
            _fixture = fixture;
            _client = fixture.Factory.CreateClient();
        }

        [Fact]
        public async Task CipherSettings_CrudAndEncryptById_RoundTripsThroughMongo()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor)) with
            {
                Name = "Integration",
                Date = new DateOnly(2026, 9, 27),
                Plugboard = new List<string> { "AB", "CD" },
            };

            // Act: create
            var createResponse = await _client.PostAsJsonAsync("/api/ciphersettings", dto);
            Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
            var created = (await createResponse.Content.ReadFromJsonAsync<CipherSettingDto>())!;
            Assert.True(ObjectId.TryParse(created.Id, out _));
            Assert.EndsWith($"/api/CipherSettings/{created.Id}", createResponse.Headers.Location!.ToString(), StringComparison.OrdinalIgnoreCase);

            // Act: get + list
            var fetched = await _client.GetFromJsonAsync<CipherSettingDto>($"/api/ciphersettings/{created.Id}");
            var list = await _client.GetFromJsonAsync<List<CipherSettingDto>>("/api/ciphersettings");

            // Assert: the document round-trips, including plugboard pairs and bypass characters
            Assert.Equal(new[] { "AB", "CD" }, fetched!.Plugboard);
            Assert.Equal(" -", fetched.BypassCharacters);
            Assert.Equal(new DateOnly(2026, 9, 27), fetched.Date);
            Assert.Contains(list!, s => s.Id == created.Id);

            // Assert: stored shape — ObjectId key, discriminator, camelCase, chars as strings
            var raw = await _fixture.Database.GetCollection<BsonDocument>("Ciphers")
                .Find(new BsonDocument("_id", ObjectId.Parse(created.Id))).SingleAsync();
            Assert.Contains("Enigma", raw["_t"].AsBsonArray.Select(v => v.AsString));
            Assert.Equal("A", raw["rotors"][0]["startingPosition"].AsString);
            Assert.False(raw.Contains("collectionName"));

            // Act: update
            var updateResponse = await _client.PutAsJsonAsync($"/api/ciphersettings/{created.Id}", created with { Name = "Renamed" });
            Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);
            Assert.Equal("Renamed", (await _client.GetFromJsonAsync<CipherSettingDto>($"/api/ciphersettings/{created.Id}"))!.Name);

            // Act: encrypt with the stored setting, then decode
            var encoded = await (await _client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = "HELLO WORLD", CipherSettingId = created.Id }))
                .Content.ReadFromJsonAsync<EncodeResponse>();
            var decoded = await (await _client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = encoded!.Output, CipherSettingId = created.Id }))
                .Content.ReadFromJsonAsync<EncodeResponse>();
            Assert.NotEqual("HELLO WORLD", encoded.Output);
            Assert.Equal("HELLO WORLD", decoded!.Output);

            // Act: delete
            Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync($"/api/ciphersettings/{created.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/ciphersettings/{created.Id}")).StatusCode);
        }

        [Fact]
        public async Task CipherSettings_InvalidSetting_ReturnsProblemDetails()
        {
            // Arrange
            var dto = CipherSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with
            {
                Reflector = new ReflectorSettingDto("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Identity"),
            };

            // Act
            var response = await _client.PostAsJsonAsync("/api/ciphersettings", dto);

            // Assert
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal("application/problem+json", response.Content.Headers.ContentType!.MediaType);
        }

        [Fact]
        public async Task CipherSettings_MalformedId_ReturnsNotFound()
        {
            // Act
            var response = await _client.GetAsync("/api/ciphersettings/not-an-object-id");

            // Assert
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }
    }
}
