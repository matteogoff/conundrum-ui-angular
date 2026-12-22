using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Caesar;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Ciphers.Vigenere;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Conundrum.Server.Tests.Unit
{
    public class CipherSettingsInitializerTests
    {
        private readonly InMemoryCipherSettingsRepository _repository = new();

        private readonly RecordingLogger<CipherSettingsInitializer> _logger = new();

        private CipherSettingsInitializer CreateTarget(bool seedPresets = true)
            => new(_repository, TestCiphers.Types, TestCiphers.Services, Options.Create(new MongoOptions { SeedPresets = seedPresets }), _logger);

        private static readonly string[] StarterNames = { "Classic Caesar", "One rotor preset", "Three rotor preset", "Vigenère with the key LEMON" };

        private static EnigmaMachineSetting LegacyTemplate() => new()
        {
            Name = "Old preset",
            Rotors = { new RotorSetting { Name = "I", Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ", Notches = "F" } },
            Reflector = new ReflectorSetting { Name = "Reflector", Map = "YRUHQSLDPXNGOKMIEBFZCWVJAT" },
        };

        [Fact]
        public async Task Start_NoTemplates_SeedsThePresets()
        {
            // Act
            await CreateTarget().StartAsync(CancellationToken.None);

            // Assert
            var templates = await _repository.ListTemplatesAsync();
            Assert.Equal(StarterNames, templates.Select(t => t.Name).Order(StringComparer.Ordinal));
            Assert.Contains(templates.OfType<EnigmaMachineSetting>(), t => t.Model == EnigmaModels.EnigmaI);
            Assert.All(templates, t => Assert.Null(t.OwnerUserId));
        }

        [Fact]
        public async Task Start_TemplatesOfOneTypeOnly_AddsTheOtherTypesStarters()
        {
            // Arrange: a database seeded before Caesar and Vigenère had starters
            foreach (var setting in new EnigmaStarterSettings().Create())
            {
                await _repository.CreateAsync(setting);
            }
            var before = (await _repository.ListTemplatesAsync()).Select(t => t.Id).ToList();

            // Act
            await CreateTarget().StartAsync(CancellationToken.None);

            // Assert: the Enigma templates are the same documents, and the other types have joined them
            var templates = await _repository.ListTemplatesAsync();
            Assert.Equal(StarterNames, templates.Select(t => t.Name).Order(StringComparer.Ordinal));
            Assert.All(before, id => Assert.Contains(templates, t => t.Id == id));
        }

        [Fact]
        public async Task Start_LegacyTemplates_AreReplacedAndUsersCopiesKept()
        {
            // Arrange
            await _repository.CreateAsync(LegacyTemplate());
            var usersCopy = LegacyTemplate();
            usersCopy.OwnerUserId = "user-a";
            await _repository.CreateAsync(usersCopy);

            // Act
            await CreateTarget().StartAsync(CancellationToken.None);

            // Assert
            var templates = await _repository.ListTemplatesAsync();
            Assert.Equal(4, templates.Count);
            Assert.DoesNotContain(templates, t => t.Name == "Old preset");
            Assert.Equal("Old preset", Assert.Single(await _repository.ListAsync("user-a")).Name);
        }

        [Fact]
        public async Task Start_CurrentTemplates_AreLeftAlone()
        {
            // Arrange
            await CreateTarget().StartAsync(CancellationToken.None);
            var before = (await _repository.ListTemplatesAsync()).Select(t => t.Id).Order().ToList();

            // Act
            await CreateTarget().StartAsync(CancellationToken.None);

            // Assert
            Assert.Equal(before, (await _repository.ListTemplatesAsync()).Select(t => t.Id).Order());
        }

        [Fact]
        public async Task Start_SeedingOff_LeavesLegacyTemplates()
        {
            // Arrange
            await _repository.CreateAsync(LegacyTemplate());

            // Act
            await CreateTarget(seedPresets: false).StartAsync(CancellationToken.None);

            // Assert
            Assert.Equal("Old preset", Assert.Single(await _repository.ListTemplatesAsync()).Name);
        }

        [Fact]
        public async Task Start_StoreCannotBeOpened_ReportsItAndLetsTheSiteStart()
        {
            // Arrange
            var failure = new TimeoutException("No server answered.");
            _repository.OpenFailure = failure;

            // Act: must not throw, or the host would stop and take the static site down with it
            await CreateTarget().StartAsync(CancellationToken.None);

            // Assert
            var entry = Assert.Single(_logger.Entries);
            Assert.Equal(LogLevel.Error, entry.Level);
            Assert.Same(failure, entry.Exception);
            Assert.Empty(_repository.All);
        }

        [Fact]
        public async Task Start_Cancelled_IsNotReportedAsAFailure()
        {
            // Arrange
            _repository.OpenFailure = new OperationCanceledException();

            // Act and assert: a host that is shutting down hears the cancellation
            await Assert.ThrowsAsync<OperationCanceledException>(() => CreateTarget().StartAsync(CancellationToken.None));
            Assert.Empty(_logger.Entries);
        }
    }
}
