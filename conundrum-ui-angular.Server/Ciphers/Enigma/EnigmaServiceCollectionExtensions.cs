using conundrum_ui_angular.Server.Models;
using Conundrum.Enigma.Catalog;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Enigma
{
    /// <summary>
    /// Registers the Enigma cipher type.
    /// </summary>
    public static class EnigmaServiceCollectionExtensions
    {
        /// <summary>
        /// Adds the Enigma's mapper, catalog and keys handler.
        /// </summary>
        public static IServiceCollection AddEnigma(this IServiceCollection services)
        {
            return services.AddCipher<EnigmaMachineSetting, EnigmaSettingDto, EnigmaSettingMapper, EnigmaCatalogProvider, EnigmaKeysHandler, EnigmaStarterSettings>(
                EnigmaMachineSetting.MachineType, "Enigma", EnigmaCatalog.About.Summary, remote: "cipherEnigma", reciprocal: true);
        }
    }
}
