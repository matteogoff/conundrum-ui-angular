using conundrum_ui_angular.Server.Models;

namespace conundrum_ui_angular.Server.Ciphers.Enigma
{
    /// <summary>
    /// The Enigma catalog: every model with its rotors, Greek wheels and reflectors, plus the Enigma-Uhr and UKW-D
    /// reference tables.
    /// </summary>
    public sealed class EnigmaCatalogProvider : ICipherCatalogProvider
    {
        private readonly EnigmaCatalogDto _catalog = EnigmaCatalogDto.FromCore();

        /// <inheritdoc />
        public object GetCatalog() => _catalog;
    }
}
