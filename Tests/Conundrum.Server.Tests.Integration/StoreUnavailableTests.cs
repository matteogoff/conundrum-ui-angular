using System.Net;
using System.Net.Http.Json;
using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Conundrum.Server.Tests.Integration
{
    /// <summary>
    /// Hosts the API with a database nothing answers for, which is what a deployed site sees while its database is
    /// down. Needs no Docker: the connection string names a closed port.
    /// </summary>
    public sealed class UnreachableStoreFixture : IAsyncLifetime
    {
        // Short timeouts, so each call fails in a fraction of a second and not after the driver's 30 seconds.
        public const string ConnectionString =
            "mongodb://store-user:store-secret@127.0.0.1:9/?serverSelectionTimeoutMS=300&connectTimeoutMS=300";

        public WebApplicationFactory<Program> Factory { get; private set; } = null!;

        public Task InitializeAsync()
        {
            Factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            {
                builder.UseEnvironment(TestAuthHandler.EnvironmentName);
                builder.UseSetting("VaultUri", string.Empty);
                builder.UseSetting("ConnectionStrings:ConundrumDBConnection", ConnectionString);
                builder.UseSetting("Mongo:SeedPresets", "true");
            });
            return Task.CompletedTask;
        }

        public HttpClient CreateClient(string? userId)
        {
            var client = Factory.CreateClient();
            if (userId is not null)
            {
                client.DefaultRequestHeaders.Add(TestAuthHandler.UserHeader, userId);
            }
            return client;
        }

        public async Task DisposeAsync() => await Factory.DisposeAsync();
    }

    public class StoreUnavailableTests : IClassFixture<UnreachableStoreFixture>
    {
        private readonly UnreachableStoreFixture _fixture;

        public StoreUnavailableTests(UnreachableStoreFixture fixture)
        {
            _fixture = fixture;
        }

        [Fact]
        public async Task Startup_StoreUnreachable_SiteStillStartsAndAsksForSignIn()
        {
            // Arrange: creating the client starts the host, and with it CipherSettingsInitializer
            var anonymous = _fixture.CreateClient(null);

            // Act
            var spa = await anonymous.GetAsync("/");
            var api = await anonymous.GetAsync("/api/ciphersettings");

            // Assert
            Assert.NotEqual(HttpStatusCode.Unauthorized, spa.StatusCode);
            Assert.True((int)spa.StatusCode < 500, $"The site answered {(int)spa.StatusCode}.");
            Assert.Equal(HttpStatusCode.Unauthorized, api.StatusCode);
        }

        [Fact]
        public async Task Api_StoreUnreachable_AnswersProblemDetailsThatDoNotNameTheStore()
        {
            // Arrange
            var client = _fixture.CreateClient(Guid.NewGuid().ToString());

            // Act
            var responses = new[]
            {
                await client.GetAsync("/api/ciphersettings"),
                await client.GetAsync("/api/v2/ciphers"),
                await client.PostAsJsonAsync("/api/encrypt", new EncodeRequest { Input = "A" }),
            };

            // Assert
            foreach (var response in responses)
            {
                var body = await response.Content.ReadAsStringAsync();
                Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
                Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
                Assert.DoesNotContain("127.0.0.1", body);
                Assert.DoesNotContain("store-secret", body);
                Assert.DoesNotContain("MongoDB", body);
            }
        }
    }
}
