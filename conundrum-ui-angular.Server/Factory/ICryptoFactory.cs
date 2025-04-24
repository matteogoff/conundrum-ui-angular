using System.Diagnostics.CodeAnalysis;
using Conundrum.Crypto;
using Conundrum.Enigma;

namespace conundrum_ui_angular.Server.Factory
{
    public interface ICryptoFactory
    {
        /// <summary>
        ///     Creates a cipher machine with the given settings.
        /// </summary>
        /// <param name="settings">The settings to use for the cipher machine.</param>
        /// <returns>The created cipher machine.</returns>
        ICipherMachine CreateCipherMachine(CipherBase settings);
    }
}
