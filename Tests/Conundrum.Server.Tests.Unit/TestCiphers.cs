using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Caesar;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Ciphers.Vigenere;
using Microsoft.Extensions.DependencyInjection;

namespace Conundrum.Server.Tests.Unit
{
    /// <summary>
    /// The cipher types as <c>Program.cs</c> registers them, for tests that need the registry or the mapper.
    /// </summary>
    internal static class TestCiphers
    {
        private static readonly IServiceProvider Services = new ServiceCollection().AddCipherTypes().AddEnigma().AddCaesar().AddVigenere().BuildServiceProvider();

        public static CipherTypeRegistry Types { get; } = Services.GetRequiredService<CipherTypeRegistry>();

        public static CipherSettingMapper Mapper { get; } = Services.GetRequiredService<CipherSettingMapper>();
    }
}
