using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Conundrum.Server.Tests.Unit
{
    public class CipherSettingsInitializerTests
    {
        private readonly InMemoryCipherSettingsRepository _repository = new();

        private CipherSettingsInitializer CreateTarget(bool seedPresets = true)
            => new(_repository, Options.Create(new MongoOptions { SeedPresets = seedPresets }), NullLogger<CipherSettingsInitializer>.Instance);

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
            Assert.Equal(new[] { "One rotor preset", "Three rotor preset" }, templates.Select(t => t.Name).Order());
            Assert.Contains(templates.Cast<EnigmaMachineSetting>(), t => t.Model == EnigmaModels.EnigmaI);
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
            Assert.Equal(2, templates.Count);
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
    }
}
