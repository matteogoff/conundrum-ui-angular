using conundrum_ui_angular.Server.Factories;
using Conundrum.Enigma;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Enigma
{
    /// <summary>
    /// The Enigma's starter settings: one for each <see cref="EnigmaPreset"/>.
    /// </summary>
    public sealed class EnigmaStarterSettings : ICipherStarterSettings
    {
        /// <inheritdoc />
        public IReadOnlyList<CipherSetting> Create()
            => Enum.GetValues<EnigmaPreset>().Select(EnigmaMachineFactory.CreateSetting).ToList<CipherSetting>();

        /// <inheritdoc />
        public bool IsOutdated(CipherSetting template)
            => template is EnigmaMachineSetting enigma && EnigmaSettingUpgrader.IsLegacy(enigma);
    }
}
