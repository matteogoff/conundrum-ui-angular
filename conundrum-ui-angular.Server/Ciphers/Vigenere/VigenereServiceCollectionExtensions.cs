using conundrum_ui_angular.Server.Models;
using Conundrum.Model;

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
            return services.AddCipher<VigenereMachineSetting, VigenereSettingDto, VigenereSettingMapper, VigenereCatalogProvider, VigenereKeysHandler>(
                VigenereMachineSetting.MachineType, "Vigenère", remote: "cipherVigenere", reciprocal: false);
        }
    }
}
