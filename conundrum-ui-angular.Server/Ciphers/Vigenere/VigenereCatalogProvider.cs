using conundrum_ui_angular.Server.Models;

namespace conundrum_ui_angular.Server.Ciphers.Vigenere
{
    /// <summary>
    /// The Vigenère catalog: the variants and the longest key.
    /// </summary>
    public sealed class VigenereCatalogProvider : ICipherCatalogProvider
    {
        private readonly VigenereCatalogDto _catalog = VigenereCatalogDto.FromCore();

        /// <inheritdoc />
        public object GetCatalog() => _catalog;
    }
}
