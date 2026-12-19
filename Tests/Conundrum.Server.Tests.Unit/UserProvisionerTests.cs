using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Users;
using Microsoft.Extensions.Logging.Abstractions;

namespace Conundrum.Server.Tests.Unit
{
    public class UserProvisionerTests
    {
        private static readonly DateTimeOffset Now = new(2026, 12, 2, 15, 30, 0, TimeSpan.Zero);

        private readonly InMemoryCipherSettingsRepository _settings = new();
        private readonly InMemoryUserRepository _users = new();
        private readonly List<string> _templateIds = new();

        public UserProvisionerTests()
        {
            foreach (var preset in Enum.GetValues<EnigmaPreset>())
            {
                _templateIds.Add(_settings.CreateAsync(EnigmaMachineFactory.CreateSetting(preset)).Result.Id!);
            }
        }

        private UserProvisioner CreateTarget() => new(_users, _settings, TestCiphers.Mapper, new FixedTimeProvider(Now), NullLogger<UserProvisioner>.Instance);

        [Fact]
        public async Task EnsureProvisioned_FirstCall_CopiesEveryTemplateWithNewIdsAndOwner()
        {
            // Act
            await CreateTarget().EnsureProvisionedAsync(new FakeCurrentUser("user-a", "Ada", "ada@example.com"));

            // Assert: the copies
            var copies = await _settings.ListAsync("user-a");
            Assert.Equal(new[] { "One rotor preset", "Three rotor preset" }, copies.Select(s => s.Name));
            Assert.All(copies, c => Assert.DoesNotContain(c.Id, _templateIds));

            // Assert: the templates are untouched
            var templates = await _settings.ListTemplatesAsync();
            Assert.Equal(_templateIds.OrderBy(id => id), templates.Select(t => t.Id).OrderBy(id => id));

            // Assert: the user record
            var user = Assert.Single(_users.All);
            Assert.Equal("user-a", user.Id);
            Assert.Equal("user-a", user.AzureAdObjectId);
            Assert.Equal("Ada", user.DisplayName);
            Assert.Equal("ada@example.com", user.Email);
            Assert.Equal(Now, user.PresetsCopiedAt);
        }

        [Fact]
        public async Task EnsureProvisioned_SecondCall_CopiesNothing()
        {
            // Arrange
            var target = CreateTarget();
            await target.EnsureProvisionedAsync(new FakeCurrentUser("user-a"));

            // Act
            await target.EnsureProvisionedAsync(new FakeCurrentUser("user-a"));

            // Assert
            Assert.Equal(2, await _settings.CountAsync("user-a"));
        }

        [Fact]
        public async Task EnsureProvisioned_AfterUserDeletesAllCopies_DoesNotCopyAgain()
        {
            // Arrange: provision, delete every copy, then start a fresh provisioner (as after a restart, no cache)
            await CreateTarget().EnsureProvisionedAsync(new FakeCurrentUser("user-a"));
            foreach (var copy in await _settings.ListAsync("user-a"))
            {
                await _settings.DeleteAsync("user-a", copy.Id!);
            }

            // Act
            await CreateTarget().EnsureProvisionedAsync(new FakeCurrentUser("user-a"));

            // Assert
            Assert.Equal(0, await _settings.CountAsync("user-a"));
        }

        [Fact]
        public async Task EnsureProvisioned_ConcurrentFirstCalls_CopyOnce()
        {
            // Arrange
            var target = CreateTarget();

            // Act
            await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => Task.Run(() => target.EnsureProvisionedAsync(new FakeCurrentUser("user-a")))));

            // Assert
            Assert.Equal(2, await _settings.CountAsync("user-a"));
        }

        [Fact]
        public async Task EnsureProvisioned_EachUser_GetsTheirOwnCopies()
        {
            // Arrange
            var target = CreateTarget();

            // Act
            await target.EnsureProvisionedAsync(new FakeCurrentUser("user-a"));
            await target.EnsureProvisionedAsync(new FakeCurrentUser("user-b"));

            // Assert
            var a = await _settings.ListAsync("user-a");
            var b = await _settings.ListAsync("user-b");
            Assert.Equal(2, a.Count);
            Assert.Equal(2, b.Count);
            Assert.Empty(a.Select(s => s.Id).Intersect(b.Select(s => s.Id)));
        }

        [Fact]
        public async Task EnsureProvisioned_LegacyTemplate_IsCopiedInTheCurrentShapeAtRevisionOne()
        {
            // Arrange: a template stored before machine models existed (rotors right to left).
            var legacy = new EnigmaMachineSetting
            {
                Name = "Zz legacy",
                Revision = 5,
                Rotors =
                {
                    new RotorSetting { Name = "III", Map = "BDFHJLCPRTXVZNYEIWGAKMUSQO", Notches = "V" },
                    new RotorSetting { Name = "I", Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ", Notches = "Q" },
                },
                Reflector = new ReflectorSetting { Name = "B", Map = "YRUHQSLDPXNGOKMIEBFZCWVJAT" },
            };
            await _settings.CreateAsync(legacy);

            // Act
            await CreateTarget().EnsureProvisionedAsync(new FakeCurrentUser("user-a"));

            // Assert
            var copy = (EnigmaMachineSetting)(await _settings.ListAsync("user-a")).Single(s => s.Name == "Zz legacy");
            Assert.Equal(EnigmaModels.Custom, copy.Model);
            Assert.Equal(new[] { "I", "III" }, copy.Rotors.Select(r => r.Name));
            Assert.Equal(1, copy.Revision);
        }
    }
}
