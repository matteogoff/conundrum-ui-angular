using Conundrum.Caesar;
using Conundrum.Enigma;
using Conundrum.Model;
using Conundrum.Vigenere;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Caesar;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Ciphers.Vigenere;
using Microsoft.Extensions.DependencyInjection;

namespace Conundrum.Server.Tests.Unit
{
    /// <summary>
    /// The settings each cipher type gives a new user.
    /// </summary>
    public class StarterSettingsTests
    {
        public static TheoryData<string> Types => new(TestCiphers.Types.Types.Select(type => type.Type));

        [Theory]
        [MemberData(nameof(Types))]
        public void Create_GivesNamedTemplatesOfTheTypeItIsRegisteredUnder(string type)
        {
            // Arrange: every type registered today has starters
            var starters = TestCiphers.Services.GetRequiredKeyedService<ICipherStarterSettings>(type);

            // Act
            var settings = starters.Create();

            // Assert: templates have no owner, and a user's list shows the name and the summary
            Assert.NotEmpty(settings);
            Assert.All(settings, setting =>
            {
                Assert.Equal(type, setting.Type);
                Assert.Null(setting.OwnerUserId);
                Assert.Null(setting.Id);
                Assert.False(string.IsNullOrWhiteSpace(setting.Name));
                Assert.False(string.IsNullOrWhiteSpace(setting.Summary));
                Assert.False(starters.IsOutdated(setting));
            });
        }

        [Fact]
        public void Create_GivesANewCopyEachTime()
        {
            // Arrange
            var starters = new CaesarStarterSettings();

            // Act & Assert: a caller may change what it is given
            Assert.NotSame(starters.Create()[0], starters.Create()[0]);
        }

        [Fact]
        public void Create_CaesarAndVigenere_AreTheCatalogsFirstEntries()
        {
            // Act
            var caesar = Assert.IsType<CaesarMachineSetting>(Assert.Single(new CaesarStarterSettings().Create()));
            var vigenere = Assert.IsType<VigenereMachineSetting>(Assert.Single(new VigenereStarterSettings().Create()));

            // Assert: each is a working machine, and says what the docs say it does
            Assert.Equal("KHOOR", string.Concat("HELLO".Select(new CaesarMachine(caesar).Encode)));
            Assert.Equal("SIXZB", string.Concat("HELLO".Select(new VigenereMachine(vigenere).Encode)));
        }

        [Fact]
        public void Create_Enigma_BuildsWorkingMachines()
        {
            // Act
            var settings = new EnigmaStarterSettings().Create().Cast<EnigmaMachineSetting>().ToList();

            // Assert
            Assert.Equal(2, settings.Count);
            Assert.All(settings, setting => Assert.NotEqual('A', new EnigmaMachine(setting).Encode('A')));
        }
    }
}
