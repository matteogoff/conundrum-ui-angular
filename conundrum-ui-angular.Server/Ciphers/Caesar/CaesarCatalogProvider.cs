using conundrum_ui_angular.Server.Models;

namespace conundrum_ui_angular.Server.Ciphers.Caesar
{
    /// <summary>
    /// The Caesar catalog: ready-made alphabets.
    /// </summary>
    public sealed class CaesarCatalogProvider : ICipherCatalogProvider
    {
        private readonly CaesarCatalogDto _catalog = CaesarCatalogDto.FromCore();

        /// <inheritdoc />
        public object GetCatalog() => _catalog;
    }
}
