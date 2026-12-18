namespace Conundrum.E2E.Shared.Api
{
    /// <summary>
    /// Known-good cipher settings for seeding scenarios.
    /// </summary>
    public static class TestCipherSettings
    {
        /// <summary>
        /// Every name the suites create starts with this, so leftovers are easy to find and remove.
        /// </summary>
        public const string NamePrefix = "E2E ";

        /// <summary>
        /// Makes <paramref name="name"/> unique to this call so parallel scenarios and repeat runs
        /// (possibly against a shared database) never confuse each other's data.
        /// </summary>
        public static string UniqueName(string name)
        {
            var baseName = name.StartsWith(NamePrefix, StringComparison.Ordinal) ? name : NamePrefix + name;
            return $"{baseName} #{Guid.NewGuid().ToString("N")[..8]}";
        }

        /// <summary>
        /// An Enigma I with rotors I-II-III, reflector B and two plugboard pairs.
        /// </summary>
        public static CipherSetting EnigmaI(string name)
        {
            return new CipherSetting(
                Id: null,
                Date: new DateOnly(2026, 9, 28),
                Type: "Enigma",
                Name: name,
                Summary: "Created by the E2E suite",
                BypassCharacters: " -",
                Rotors: new List<RotorSetting>
                {
                    new("I", "A", null, 0, "EKMFLGDQVZNTOWYHXUSPAIBRCJ", "Q"),
                    new("II", "A", null, 0, "AJDKSIRUXBLHWTMCQGZNPYFVOE", "E"),
                    new("III", "A", null, 0, "BDFHJLCPRTXVZNYEIWGAKMUSQO", "V"),
                },
                Reflector: new ReflectorSetting("YRUHQSLDPXNGOKMIEBFZCWVJAT", "B"),
                Plugboard: new List<string> { "AB", "CD" },
                Model: "EnigmaI");
        }
    }
}
