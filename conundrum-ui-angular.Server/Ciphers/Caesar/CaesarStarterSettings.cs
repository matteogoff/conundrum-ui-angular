using Conundrum.Caesar;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Caesar
{
    /// <summary>
    /// The Caesar's starter setting: the first ready-made cipher in Core's catalog.
    /// </summary>
    public sealed class CaesarStarterSettings : ICipherStarterSettings
    {
        /// <inheritdoc />
        public IReadOnlyList<CipherSetting> Create()
        {
            var preset = CaesarCatalog.Presets[0];
            return new CipherSetting[]
            {
                new CaesarMachineSetting
                {
                    Name = preset.Name,
                    Summary = preset.Description,
                    Map = preset.Map,
                    StartingPosition = preset.StartingPosition,
                    Step = preset.Step,
                    BypassCharacters = { ' ' },
                },
            };
        }
    }
}
