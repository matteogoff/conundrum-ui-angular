using Conundrum.Crypto;
using Conundrum.Enigma;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Factories
{
    public enum EnigmaPreset
    {
        OneRotor,
        ThreeRotor,
    }

    public static class EnigmaMachineFactory
    {
        private const string Reflector = "YRUHQSLDPXNGOKMIEBFZCWVJAT";

        /// <summary>
        /// Creates a pre-configured EnigmaMachine instance.
        /// </summary>
        /// <param name="preset">The preset configuration to use.</param>
        /// <returns>A configured EnigmaMachine instance.</returns>
        public static ICipherMachine Create(EnigmaPreset preset)
        {
            return new EnigmaMachine(CreateSetting(preset));
        }

        /// <summary>
        /// Creates the settings for a preset, e.g. to seed the settings store.
        /// </summary>
        /// <param name="preset">The preset configuration to use.</param>
        /// <returns>A new, unsaved <see cref="EnigmaMachineSetting"/>.</returns>
        public static EnigmaMachineSetting CreateSetting(EnigmaPreset preset)
        {
            return preset switch
            {
                EnigmaPreset.OneRotor => new EnigmaMachineSetting
                {
                    Name = "One rotor preset",
                    Summary = "Rotor I, reflector B, plug A-K",
                    Rotors = { new RotorSetting { Name = "I", Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ", Notches = "F" } },
                    Reflector = new ReflectorSetting { Name = "Reflector", Map = Reflector },
                    Plugboard = new PlugBoardSetting { Pairs = { "AK" } },
                    BypassCharacters = { ' ', '-' },
                },
                EnigmaPreset.ThreeRotor => new EnigmaMachineSetting
                {
                    Name = "Three rotor preset",
                    Summary = "Rotors I-II-III, reflector B, plug C-J",
                    Rotors =
                    {
                        new RotorSetting { Name = "I", Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ", Notches = "Q" },
                        new RotorSetting { Name = "II", Map = "AJDKSIRUXBLHWTMCQGZNPYFVOE", Notches = "D" },
                        new RotorSetting { Name = "III", Map = "BDFHJLCPRTXVZNYEIWGAKMUSQO", Notches = "F" },
                    },
                    Reflector = new ReflectorSetting { Name = "Reflector", Map = Reflector },
                    Plugboard = new PlugBoardSetting { Pairs = { "CJ" } },
                    BypassCharacters = { ' ', '-' },
                },
                _ => throw new ArgumentException($"Unknown preset: {preset}", nameof(preset)),
            };
        }
    }
}
