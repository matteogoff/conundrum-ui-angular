using System.Net;
using System.Net.Http.Json;
using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MongoDB.Bson;
using MongoDB.Driver;
using Testcontainers.MongoDb;

namespace Conundrum.Server.Tests.Integration
{
    /// <summary>
    /// Hosts the API against a throwaway MongoDB container, in the Testing environment so requests authenticate with
    /// the <c>X-Test-User</c> header. Startup seeds the two preset templates. Requires Docker.
    /// </summary>
    public sealed class ConundrumApiFixture : IAsyncLifetime
    {
        private readonly MongoDbContainer _mongo = new MongoDbBuilder("mongo:7").Build();

        public const string DatabaseName = "conundrum-tests";

        public WebApplicationFactory<Program> Factory { get; private set; } = null!;

        public IMongoDatabase Database { get; private set; } = null!;

        public IMongoCollection<BsonDocument> Ciphers => Database.GetCollection<BsonDocument>("Ciphers");

        public async Task InitializeAsync()
        {
            await _mongo.StartAsync();
            var connectionString = _mongo.GetConnectionString();
            Database = new MongoClient(connectionString).GetDatabase(DatabaseName);
            Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment(TestAuthHandler.EnvironmentName);
                builder.UseSetting("VaultUri", string.Empty);
                builder.UseSetting("ConnectionStrings:ConundrumDBConnection", connectionString);
                builder.UseSetting("Mongo:DatabaseName", DatabaseName);
                builder.UseSetting("Mongo:SeedPresets", "true");
            });
        }

        /// <summary>
        /// Creates a client signed in as <paramref name="userId"/>, or anonymous when it is <see langword="null"/>.
        /// </summary>
        public HttpClient CreateClient(string? userId)
        {
            var client = Factory.CreateClient();
            if (userId is not null)
            {
                client.DefaultRequestHeaders.Add(TestAuthHandler.UserHeader, userId);
            }
            return client;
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

        // Each test acts as its own new user, so tests sharing the database don't see each other's settings.
        private readonly string _userId = NewUserId();
        private readonly HttpClient _client;

        public CipherSettingsApiTests(ConundrumApiFixture fixture)
        {
            _fixture = fixture;
            _client = fixture.CreateClient(_userId);
        }

        private static string NewUserId() => Guid.NewGuid().ToString();

        private static EnigmaSettingDto Draft(string name = "Integration") =>
            EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.ThreeRotor)) with
            {
                Name = name,
                Date = new DateOnly(2026, 9, 27),
                Plugboard = new List<string> { "AB", "CD" },
            };

        private async Task<EnigmaSettingDto> CreateAsync(HttpClient client, EnigmaSettingDto dto)
        {
            var response = await client.PostAsJsonAsync("/api/ciphersettings", dto);
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<EnigmaSettingDto>())!;
        }

        private Task<BsonDocument> RawAsync(string id) =>
            _fixture.Ciphers.Find(new BsonDocument("_id", ObjectId.Parse(id))).SingleAsync();

        [Fact]
        public async Task Create_StoresSettingOwnedByCaller()
        {
            // Act
            var response = await _client.PostAsJsonAsync("/api/ciphersettings", Draft());

            // Assert: response
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var created = (await response.Content.ReadFromJsonAsync<EnigmaSettingDto>())!;
            Assert.True(ObjectId.TryParse(created.Id, out _));
            Assert.EndsWith($"/api/CipherSettings/{created.Id}", response.Headers.Location!.ToString(), StringComparison.OrdinalIgnoreCase);

            // Assert: stored shape — owner, ObjectId key, discriminator, camelCase, chars as strings
            var raw = await RawAsync(created.Id!);
            Assert.Equal(_userId, raw["ownerUserId"].AsString);
            Assert.Contains("Enigma", raw["_t"].AsBsonArray.Select(v => v.AsString));
            Assert.Equal("A", raw["rotors"][0]["startingPosition"].AsString);
            Assert.False(raw.Contains("collectionName"));
            Assert.Equal("EnigmaI", raw["model"].AsString);
            Assert.Equal(1, raw["revision"].AsInt32);
        }

        [Fact]
        public async Task GetAndList_RoundTripTheStoredSetting()
        {
            // Arrange
            var created = await CreateAsync(_client, Draft());

            // Act
            var fetched = await _client.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{created.Id}");
            var list = await _client.GetFromJsonAsync<List<EnigmaSettingDto>>("/api/ciphersettings");

            // Assert
            Assert.Equal(new[] { "AB", "CD" }, fetched!.Plugboard);
            Assert.Equal(" -", fetched.BypassCharacters);
            Assert.Equal(new DateOnly(2026, 9, 27), fetched.Date);
            Assert.Contains(list!, s => s.Id == created.Id);
        }

        [Fact]
        public async Task List_IsSortedByName()
        {
            // Arrange (the caller also has their two preset copies)
            await CreateAsync(_client, Draft("Zulu"));
            await CreateAsync(_client, Draft("Alpha"));

            // Act
            var names = (await _client.GetFromJsonAsync<List<EnigmaSettingDto>>("/api/ciphersettings"))!.Select(s => s.Name).ToList();

            // Assert
            Assert.Equal(names.OrderBy(n => n, StringComparer.Ordinal), names);
            Assert.Contains("Alpha", names);
            Assert.Contains("Zulu", names);
        }

        [Fact]
        public async Task Update_PersistsAndKeepsOwner()
        {
            // Arrange
            var created = await CreateAsync(_client, Draft());

            // Act
            var response = await _client.PutAsJsonAsync($"/api/ciphersettings/{created.Id}", created with { Name = "Renamed" });

            // Assert
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal("Renamed", (await _client.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{created.Id}"))!.Name);
            Assert.Equal(_userId, (await RawAsync(created.Id!))["ownerUserId"].AsString);
        }

        [Fact]
        public async Task Delete_RemovesTheSetting()
        {
            // Arrange
            var created = await CreateAsync(_client, Draft());

            // Act
            var response = await _client.DeleteAsync($"/api/ciphersettings/{created.Id}");

            // Assert
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/ciphersettings/{created.Id}")).StatusCode);
        }

        [Fact]
        public async Task Encrypt_WithStoredSetting_DecodesAndRecordsLastUsedDate()
        {
            // Arrange
            var created = await CreateAsync(_client, Draft());

            // Act
            var encoded = await (await _client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = "HELLO WORLD", CipherSettingId = created.Id }))
                .Content.ReadFromJsonAsync<EncodeResponse>();
            var decoded = await (await _client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = encoded!.Output, CipherSettingId = created.Id }))
                .Content.ReadFromJsonAsync<EncodeResponse>();

            // Assert
            Assert.NotEqual("HELLO WORLD", encoded.Output);
            Assert.Equal("HELLO WORLD", decoded!.Output);
            var fetched = await _client.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{created.Id}");
            Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow), fetched!.Date);
        }

        [Fact]
        public async Task CipherSettings_InvalidSetting_ReturnsProblemDetails()
        {
            // Arrange
            var dto = EnigmaSettingMapper.ToDto(EnigmaMachineFactory.CreateSetting(EnigmaPreset.OneRotor)) with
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

        [Fact]
        public async Task Api_WithoutSignIn_ReturnsUnauthorized_ButSpaStaysPublic()
        {
            // Arrange
            var anonymous = _fixture.CreateClient(null);
            const string id = "000000000000000000000000";
            var dto = Draft();

            // Act
            var responses = new[]
            {
                await anonymous.GetAsync("/api/ciphersettings"),
                await anonymous.GetAsync($"/api/ciphersettings/{id}"),
                await anonymous.PostAsJsonAsync("/api/ciphersettings", dto),
                await anonymous.PutAsJsonAsync($"/api/ciphersettings/{id}", dto),
                await anonymous.DeleteAsync($"/api/ciphersettings/{id}"),
                await anonymous.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = "A" }),
                await anonymous.GetAsync("/api/v2/ciphers"),
                await anonymous.GetAsync("/api/v2/ciphers/enigma/catalog"),
                await anonymous.PostAsJsonAsync("/api/v2/ciphers/enigma/keys", new EnigmaKeysRequest { Setting = dto, Input = "A" }),
            };
            var spa = await anonymous.GetAsync("/");

            // Assert
            Assert.All(responses, r => Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode));
            Assert.NotEqual(HttpStatusCode.Unauthorized, spa.StatusCode);
        }

        [Fact]
        public async Task SignInRedirectPage_IsPublicAndNeverCached()
        {
            // Act
            var response = await _fixture.CreateClient(null).GetAsync("/redirect?code=abc");

            // Assert
            Assert.NotEqual(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.True(response.Headers.CacheControl?.NoStore);
        }

        [Fact]
        public async Task Users_CannotSeeOrChangeEachOthersSettings()
        {
            // Arrange
            var other = _fixture.CreateClient(NewUserId());
            var mine = await CreateAsync(_client, Draft("Mine"));
            var theirs = await CreateAsync(other, Draft("Theirs"));

            // Act
            var myList = await _client.GetFromJsonAsync<List<EnigmaSettingDto>>("/api/ciphersettings");
            var get = await _client.GetAsync($"/api/ciphersettings/{theirs.Id}");
            var put = await _client.PutAsJsonAsync($"/api/ciphersettings/{theirs.Id}", theirs with { Name = "Hijacked" });
            var delete = await _client.DeleteAsync($"/api/ciphersettings/{theirs.Id}");
            var encrypt = await _client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = "A", CipherSettingId = theirs.Id });

            // Assert
            Assert.Contains(myList!, s => s.Id == mine.Id);
            Assert.DoesNotContain(myList!, s => s.Id == theirs.Id);
            Assert.All(new[] { get, put, delete, encrypt }, r => Assert.Equal(HttpStatusCode.NotFound, r.StatusCode));
            Assert.Equal("Theirs", (await other.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{theirs.Id}"))!.Name);
        }

        [Fact]
        public async Task FirstRequests_CopyPresetsExactlyOnce_AndEachSeesThem()
        {
            // Arrange: a brand-new user firing several first requests at once
            var client = _fixture.CreateClient(NewUserId());

            // Act
            var lists = await Task.WhenAll(Enumerable.Range(0, 10)
                .Select(_ => client.GetFromJsonAsync<List<EnigmaSettingDto>>("/api/ciphersettings")));

            // Assert
            Assert.All(lists, list => Assert.Equal(
                new[] { "Classic Caesar", "One rotor preset", "Three rotor preset", "Vigenère with the key LEMON" },
                list!.Select(s => s.Name).Order(StringComparer.Ordinal)));
        }

        [Fact]
        public async Task FirstRequest_StoresUserRecord()
        {
            // Act
            await _client.GetAsync("/api/ciphersettings");

            // Assert
            var user = await _fixture.Database.GetCollection<BsonDocument>("Users")
                .Find(new BsonDocument("_id", _userId)).SingleAsync();
            Assert.Equal(_userId, user["azureAdObjectId"].AsString);
            Assert.Equal(BsonType.DateTime, user["presetsCopiedAt"].BsonType);
        }

        [Fact]
        public async Task Startup_SeedsTemplatesOnce_AndCreatesOwnerNameIndex()
        {
            // Arrange
            var templates = Builders<BsonDocument>.Filter.Eq("ownerUserId", BsonNull.Value);
            var initializer = _fixture.Factory.Services.GetServices<IHostedService>().OfType<CipherSettingsInitializer>().Single();

            // Act: run startup again
            await initializer.StartAsync(CancellationToken.None);

            // Assert
            Assert.Equal(4, await _fixture.Ciphers.CountDocumentsAsync(templates));
            var indexes = await (await _fixture.Ciphers.Indexes.ListAsync()).ToListAsync();
            Assert.Contains(indexes, i => i["key"].AsBsonDocument == new BsonDocument { { "ownerUserId", 1 }, { "name", 1 } });
        }

        [Fact]
        public async Task Update_StaleRevision_ReturnsConflictAndKeepsTheFirstSave()
        {
            // Arrange: two copies of the same setting, loaded at revision 1.
            var created = await CreateAsync(_client, Draft());
            var first = await _client.PutAsJsonAsync($"/api/ciphersettings/{created.Id}", created with { Name = "First" });

            // Act
            var second = await _client.PutAsJsonAsync($"/api/ciphersettings/{created.Id}", created with { Name = "Second" });

            // Assert
            Assert.Equal(2, (await first.Content.ReadFromJsonAsync<EnigmaSettingDto>())!.Revision);
            Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
            var stored = await _client.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{created.Id}");
            Assert.Equal(("First", 2), (stored!.Name, stored.Revision));
        }

        [Fact]
        public async Task Update_DocumentStoredWithoutRevision_CountsAsRevisionOne()
        {
            // Arrange: a document written before revisions existed.
            var created = await CreateAsync(_client, Draft());
            await _fixture.Ciphers.UpdateOneAsync(new BsonDocument("_id", ObjectId.Parse(created.Id)), new BsonDocument("$unset", new BsonDocument("revision", "")));
            var loaded = await _client.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{created.Id}");

            // Act
            var response = await _client.PutAsJsonAsync($"/api/ciphersettings/{created.Id}", loaded! with { Name = "Saved" });

            // Assert
            Assert.Equal(1, loaded.Revision);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal(2, (await RawAsync(created.Id!))["revision"].AsInt32);
        }

        [Fact]
        public async Task Get_LegacyDocument_IsServedInTheCurrentShape()
        {
            // Arrange: a document in the legacy shape, with no model and its rotors fast-first.
            var created = await CreateAsync(_client, Draft());
            var raw = await RawAsync(created.Id!);
            raw.Remove("model");
            raw["rotors"] = new BsonArray(raw["rotors"].AsBsonArray.Reverse());
            await _fixture.Ciphers.ReplaceOneAsync(new BsonDocument("_id", raw["_id"]), raw);

            // Act
            var fetched = await _client.GetFromJsonAsync<EnigmaSettingDto>($"/api/ciphersettings/{created.Id}");

            // Assert
            Assert.Equal("Custom", fetched!.Model);
            Assert.Equal(new[] { "I", "II", "III" }, fetched.Rotors.Select(r => r.Name));
        }

        [Fact]
        public async Task Catalog_ListsTheModels()
        {
            // Act
            var response = await _client.GetAsync("/api/v2/ciphers/enigma/catalog");
            var catalog = await response.Content.ReadFromJsonAsync<EnigmaCatalogDto>();

            // Assert
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains(catalog!.Models, m => m.Id == "M4" && m.GreekWheels.Count == 2);
            Assert.Equal(10, catalog.Uhr.Cables);
            Assert.True(response.Headers.CacheControl?.Private ?? false);
        }

        [Fact]
        public async Task Keys_WithStoredSetting_EncodesAndTheReplyDecodes()
        {
            // Arrange
            var created = await CreateAsync(_client, Draft());

            // Act: type a message in two batches, then type the ciphertext from the start.
            var first = await (await _client.PostAsJsonAsync("/api/v2/ciphers/enigma/keys", new EnigmaKeysRequest { CipherSettingId = created.Id, Revision = 1, Input = "HELLO" }))
                .Content.ReadFromJsonAsync<EnigmaKeysResponse>();
            var second = await (await _client.PostAsJsonAsync("/api/v2/ciphers/enigma/keys", new EnigmaKeysRequest { CipherSettingId = created.Id, Positions = first!.Positions, Input = "WORLD" }))
                .Content.ReadFromJsonAsync<EnigmaKeysResponse>();
            var cipher = new string(first.Steps.Concat(second!.Steps).Select(s => s.Output).ToArray());
            var plain = await (await _client.PostAsJsonAsync("/api/v2/ciphers/enigma/keys", new EnigmaKeysRequest { CipherSettingId = created.Id, Input = cipher }))
                .Content.ReadFromJsonAsync<EnigmaKeysResponse>();

            // Assert
            Assert.Equal("HELLOWORLD", new string(plain!.Steps.Select(s => s.Output).ToArray()));
            Assert.Equal("EnigmaI", plain.Model);
            var encrypted = await (await _client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = "HELLOWORLD", CipherSettingId = created.Id }))
                .Content.ReadFromJsonAsync<EncodeResponse>();
            Assert.Equal(encrypted!.Output, cipher);
        }

        [Fact]
        public async Task Keys_StaleRevision_ReturnsConflict()
        {
            // Arrange
            var created = await CreateAsync(_client, Draft());
            await _client.PutAsJsonAsync($"/api/ciphersettings/{created.Id}", created with { Name = "Changed" });

            // Act
            var response = await _client.PostAsJsonAsync("/api/v2/ciphers/enigma/keys", new EnigmaKeysRequest { CipherSettingId = created.Id, Revision = 1, Input = "A" });

            // Assert
            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        }
    }
}
