using Conundrum.Crypto;
using Conundrum.Enigma;
using Conundrum.Enigma.Catalog;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Factories
{
    /// <summary>
    /// The starter settings every user gets a copy of.
    /// </summary>
    public enum EnigmaPreset
    {
        /// <summary>A one-rotor <see cref="EnigmaModels.Custom"/> machine: rotor I and reflector B. Also the
        /// default for <c>POST /api/encrypt</c> without a setting.</summary>
        OneRotor,

        /// <summary>An Enigma I with rotors I-II-III and reflector B.</summary>
        ThreeRotor,
    }

    /// <summary>
    /// Builds the preset settings, and machines from them. Wirings come from Core's <see cref="EnigmaCatalog"/>.
    /// </summary>
    public static class EnigmaMachineFactory
    {
        /// <summary>
        /// Builds a machine from a preset.
        /// </summary>
        public static ICipherMachine Create(EnigmaPreset preset)
        {
            return new EnigmaMachine(CreateSetting(preset));
        }

        /// <summary>
        /// Builds a new copy of a preset setting, in the current shape (model set, rotors left to right).
        /// </summary>
        public static EnigmaMachineSetting CreateSetting(EnigmaPreset preset)
        {
            var enigmaI = EnigmaCatalog.Find(EnigmaModels.EnigmaI)!;
            var reflectorB = enigmaI.FindReflector("B")!;
            RotorSetting Rotor(string name)
            {
                var wheel = enigmaI.FindRotor(name)!;
                return new RotorSetting { Name = wheel.Name, Map = wheel.Wiring, Notches = wheel.Turnovers };
            }

            return preset switch
            {
                EnigmaPreset.OneRotor => new EnigmaMachineSetting
                {
                    Name = "One rotor preset",
                    Summary = "Rotor I, reflector B, plug A-K",
                    Model = EnigmaModels.Custom,
                    Rotors = { Rotor("I") },
                    Reflector = new ReflectorSetting { Name = reflectorB.Name, Map = reflectorB.Wiring },
                    Plugboard = new PlugBoardSetting { Pairs = { "AK" } },
                    BypassCharacters = { ' ', '-' },
                },
                EnigmaPreset.ThreeRotor => new EnigmaMachineSetting
                {
                    Name = "Three rotor preset",
                    Summary = "Enigma I: rotors I-II-III, reflector B, plug C-J",
                    Model = EnigmaModels.EnigmaI,
                    Rotors = { Rotor("I"), Rotor("II"), Rotor("III") },
                    Reflector = new ReflectorSetting { Name = reflectorB.Name, Map = reflectorB.Wiring },
                    Plugboard = new PlugBoardSetting { Pairs = { "CJ" } },
                    BypassCharacters = { ' ', '-' },
                },
                _ => throw new ArgumentException($"Unknown preset: {preset}", nameof(preset)),
            };
        }
    }
}
