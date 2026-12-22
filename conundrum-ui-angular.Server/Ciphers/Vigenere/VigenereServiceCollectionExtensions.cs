using conundrum_ui_angular.Server.Models;
using Conundrum.Model;
using Conundrum.Vigenere;

namespace conundrum_ui_angular.Server.Ciphers.Vigenere
{
    /// <summary>
    /// Registers the Vigenère cipher type.
    /// </summary>
    public static class VigenereServiceCollectionExtensions
    {
        /// <summary>
        /// Adds the Vigenère's mapper, catalog and keys handler.
        /// </summary>
        public static IServiceCollection AddVigenere(this IServiceCollection services)
        {
            // Not reciprocal as a type, because most variants aren't. The catalog says which are.
            return services.AddCipher<VigenereMachineSetting, VigenereSettingDto, VigenereSettingMapper, VigenereCatalogProvider, VigenereKeysHandler, VigenereStarterSettings>(
                VigenereMachineSetting.MachineType, "Vigenère", VigenereCatalog.About.Summary, remote: "cipherVigenere", reciprocal: false);
        }
    }
}
