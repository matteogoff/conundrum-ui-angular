using Conundrum.Vigenere;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of the Vigenère catalog.
    /// </summary>
    /// <param name="Variants">Every variant. A new setting starts from the first.</param>
    /// <param name="MaxKeyLength">The most characters a key may have.</param>
    /// <param name="About">What to tell a reader about the cipher.</param>
    public record VigenereCatalogDto(IReadOnlyList<VigenereVariantDto> Variants, int MaxKeyLength, CipherAboutDto About)
    {
        /// <summary>
        /// Builds the catalog from Core's <see cref="VigenereCatalog"/>.
        /// </summary>
        public static VigenereCatalogDto FromCore()
        {
            return new VigenereCatalogDto(
                VigenereCatalog.Variants.Select(v => new VigenereVariantDto(v.Id, v.Name, v.Description, v.KeyCharacters, v.ExampleKey, v.Reciprocal, v.ExampleAlphabet)).ToList(),
                VigenereCatalog.MaxKeyLength,
                CipherAboutDto.From(VigenereCatalog.About));
        }
    }

    /// <summary>
    /// Wire shape of one variant of the Vigenère cipher.
    /// </summary>
    /// <param name="Id">The value for <see cref="VigenereSettingDto.Variant"/>.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Description">What it does.</param>
    /// <param name="KeyCharacters">The characters a key may have.</param>
    /// <param name="ExampleKey">A key to start a new setting from.</param>
    /// <param name="Reciprocal">Whether encrypting and decrypting are the same, so that the direction makes no difference.</param>
    /// <param name="ExampleAlphabet">An alphabet to start a new setting from, when the variant counts along the setting's
    /// own <see cref="VigenereSettingDto.Alphabet"/>; <see langword="null"/> when it counts along A to Z and a setting
    /// has none.</param>
    public record VigenereVariantDto(
        string Id,
        string Name,
        string Description,
        string KeyCharacters,
        string ExampleKey,
        bool Reciprocal,
        string? ExampleAlphabet);
}
