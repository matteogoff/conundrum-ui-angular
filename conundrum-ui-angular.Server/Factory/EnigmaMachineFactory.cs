using System;
using Conundrum.Crypto;
using Conundrum.Enigma;

namespace conundrum_ui_angular.Server.Factories
{
    public enum EnigmaPreset
    {
        OneRotor,
        ThreeRotor,
    }

    public static class EnigmaMachineFactory
    {
        /// <summary>
        /// Creates a pre-configured EnigmaMachine instance.
        /// </summary>
        /// <param name="preset">The preset configuration to use.</param>
        /// <returns>A configured EnigmaMachine instance.</returns>
        public static ICipherMachine Create(EnigmaPreset preset)
        {
            ICipherMachine machine = null;

            switch (preset)
            {
                case EnigmaPreset.OneRotor:
                    machine = ConfigureOneRotor();
                    break;
                case EnigmaPreset.ThreeRotor:
                    machine = ConfigureThreeRotor();
                    break;
                default:
                    throw new ArgumentException($"Unknown preset: {preset}");
            }

            return machine;
        }

        private static ICipherMachine ConfigureOneRotor()
        {
            var rotors = new List<Rotor>
            {
                new Rotor("EKMFLGDQVZNTOWYHXUSPAIBRCJ", "F", name:"I")
            };
            var reflector = new Reflector("YRUHQSLDPXNGOKMIEBFZCWVJAT");
            var plugboard = new Dictionary<char, char>
            {
                {'A', 'K'},
                {'K', 'A'}
            };
            ICipherMachine result = new EnigmaMachine(rotors, reflector, plugboard);

            return result;
        }

        private static ICipherMachine ConfigureThreeRotor()
        {
            var rotors = new List<Rotor>
            {
                new Rotor("EKMFLGDQVZNTOWYHXUSPAIBRCJ", "Q", name:"I"),
                new Rotor("AJDKSIRUXBLHWTMCQGZNPYFVOE", "D", name:"II"),
                new Rotor("BDFHJLCPRTXVZNYEIWGAKMUSQO", "F", name:"III")
            };
            var reflector = new Reflector("YRUHQSLDPXNGOKMIEBFZCWVJAT");
            var plugboard = new Dictionary<char, char>
            {
                {'C', 'J'},
                {'J', 'C'}
            };

            ICipherMachine result = new EnigmaMachine(rotors, reflector, plugboard);

            return result;
        }
    }
}
