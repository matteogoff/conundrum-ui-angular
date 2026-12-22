using conundrum_ui_angular.Server.Models;
using Conundrum.Caesar;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Caesar
{
    /// <summary>
    /// Registers the Caesar cipher type.
    /// </summary>
    public static class CaesarServiceCollectionExtensions
    {
        /// <summary>
        /// Adds the Caesar's mapper, catalog and keys handler.
        /// </summary>
        public static IServiceCollection AddCaesar(this IServiceCollection services)
        {
            return services.AddCipher<CaesarMachineSetting, CaesarSettingDto, CaesarSettingMapper, CaesarCatalogProvider, CaesarKeysHandler, CaesarStarterSettings>(
                CaesarMachineSetting.MachineType, "Caesar", CaesarCatalog.About.Summary, remote: "cipherCaesar", reciprocal: false);
        }
    }
}
