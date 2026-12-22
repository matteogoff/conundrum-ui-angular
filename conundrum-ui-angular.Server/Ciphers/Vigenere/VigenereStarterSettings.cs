using Conundrum.Model;
using Conundrum.Vigenere;

namespace conundrum_ui_angular.Server.Ciphers.Vigenere
{
    /// <summary>
    /// The Vigenère's starter setting: the first variant in Core's catalog, with its example key.
    /// </summary>
    public sealed class VigenereStarterSettings : ICipherStarterSettings
    {
        /// <inheritdoc />
        public IReadOnlyList<CipherSetting> Create()
        {
            var variant = VigenereCatalog.Variants[0];
            return new CipherSetting[]
            {
                new VigenereMachineSetting
                {
                    Name = $"{variant.Name} with the key {variant.ExampleKey}",
                    Summary = variant.Description,
                    Variant = variant.Id,
                    Key = variant.ExampleKey,
                    BypassCharacters = { ' ' },
                },
            };
        }
    }
}
