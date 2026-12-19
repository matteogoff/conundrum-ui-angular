using conundrum_ui_angular.Server.Models;

namespace conundrum_ui_angular.Server.Ciphers.Caesar
{
    /// <summary>
    /// The Caesar catalog: ready-made alphabets.
    /// </summary>
    public sealed class CaesarCatalogProvider : ICipherCatalogProvider
    {
        private const string Plain = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

        private readonly CaesarCatalogDto _catalog = new(new[]
        {
            new CaesarPresetDto("Identity", "The plain alphabet. The first letter is shifted by 1, the next by 2, and so on.", Plain, "A"),
            new CaesarPresetDto("Trithemius", "The plain alphabet, but the first letter isn't shifted: the tabula recta of 1508.", Plain, "Z"),
            new CaesarPresetDto("Reversed", "The alphabet backwards.", "ZYXWVUTSRQPONMLKJIHGFEDCBA", "A"),
        });

        /// <inheritdoc />
        public object GetCatalog() => _catalog;
    }
}
