using Conundrum.Enigma;
using Conundrum.Enigma.Catalog;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of the Enigma catalog: every machine model with its parts, plus the reference tables for the
    /// Enigma-Uhr and the UKW-D, so clients never hard-code wirings.
    /// </summary>
    /// <param name="Models">Every catalog model. <c>"Custom"</c> is not listed: it takes its wirings from the setting.</param>
    /// <param name="Uhr">The Enigma-Uhr reference data.</param>
    /// <param name="UkwD">The UKW-D reference data.</param>
    /// <param name="About">What to tell a reader about the machine.</param>
    public record EnigmaCatalogDto(IReadOnlyList<EnigmaModelDto> Models, UhrReferenceDto Uhr, UkwDReferenceDto UkwD, CipherAboutDto About)
    {
        /// <summary>
        /// Builds the catalog from Core's <see cref="EnigmaCatalog"/>.
        /// </summary>
        public static EnigmaCatalogDto FromCore()
        {
            return new EnigmaCatalogDto(
                EnigmaCatalog.Models.Select(EnigmaModelDto.From).ToList(),
                new UhrReferenceDto(UhrPlugboard.PositionCount, UhrPlugboard.CableCount, UhrPlugboard.TensCode, UhrPlugboard.UnitsCode),
                new UkwDReferenceDto(Conundrum.Enigma.UkwD.PairCount, Conundrum.Enigma.UkwD.FixedPair, Conundrum.Enigma.UkwD.GermanToBletchley),
                CipherAboutDto.From(EnigmaCatalog.About));
        }
    }

    /// <summary>
    /// Wire shape of one Enigma model.
    /// </summary>
    /// <param name="Id">The id to store in <see cref="EnigmaSettingDto.Model"/>, e.g. <c>"EnigmaI"</c>.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Group">The family to list the model under, such as <c>"Navy"</c>.</param>
    /// <param name="Note">One or two short sentences on when it was used and what sets it apart.</param>
    /// <param name="EntryWheel">The entry wheel wiring.</param>
    /// <param name="Stepping">The stepping mechanism: <c>"Lever"</c> (with the double step) or <c>"CogWheel"</c> (odometer).</param>
    /// <param name="RotorSlots">The number of rotor slots, not counting the M4's Greek wheel.</param>
    /// <param name="Rotors">The rotors in the model's rotor box.</param>
    /// <param name="GreekWheels">The Greek wheels for the extra left slot (M4 only).</param>
    /// <param name="Reflectors">The reflectors the model can be fitted with.</param>
    /// <param name="ReflectorSettable">Whether the reflector has a ring and a start position.</param>
    /// <param name="ReflectorDriven">Whether the reflector moves while typing.</param>
    /// <param name="NotchOnBody">Whether the turnover notch is on the rotor body, so the ring setting doesn't move it.</param>
    /// <param name="HasPlugboard">Whether the model has a plugboard.</param>
    /// <param name="MaxPlugPairs">The most plugboard pairs allowed.</param>
    /// <param name="UhrAllowed">Whether an Enigma-Uhr can be attached.</param>
    public record EnigmaModelDto(
        string Id,
        string Name,
        string Group,
        string Note,
        string EntryWheel,
        string Stepping,
        int RotorSlots,
        IReadOnlyList<WheelDto> Rotors,
        IReadOnlyList<WheelDto> GreekWheels,
        IReadOnlyList<ReflectorDto> Reflectors,
        bool ReflectorSettable,
        bool ReflectorDriven,
        bool NotchOnBody,
        bool HasPlugboard,
        int MaxPlugPairs,
        bool UhrAllowed)
    {
        /// <summary>
        /// Maps a Core model definition.
        /// </summary>
        public static EnigmaModelDto From(EnigmaModelDefinition model)
        {
            return new EnigmaModelDto(
                model.Id,
                model.Name,
                model.Group,
                model.Note,
                model.EntryWheel,
                model.Stepping.ToString(),
                model.RotorSlots,
                model.Rotors.Select(w => new WheelDto(w.Name, w.Wiring, w.Turnovers)).ToList(),
                model.GreekWheels.Select(w => new WheelDto(w.Name, w.Wiring, w.Turnovers)).ToList(),
                model.Reflectors.Select(r => new ReflectorDto(r.Name, r.Wiring, r.Rewirable)).ToList(),
                model.ReflectorSettable,
                model.ReflectorDriven,
                model.NotchOnBody,
                model.HasPlugboard,
                model.MaxPlugPairs,
                model.UhrAllowed);
        }
    }

    /// <summary>
    /// Wire shape of a rotor or Greek wheel.
    /// </summary>
    /// <param name="Name">The wheel's name, e.g. <c>"I"</c> or <c>"Beta"</c>.</param>
    /// <param name="Wiring">The wiring at ring A, position A.</param>
    /// <param name="Turnovers">The window letters at which the next key press steps the wheel to the left; empty for
    /// a wheel that never steps.</param>
    public record WheelDto(string Name, string Wiring, string Turnovers);

    /// <summary>
    /// Wire shape of a reflector.
    /// </summary>
    /// <param name="Name">The reflector's name, e.g. <c>"B"</c> or <c>"D"</c>.</param>
    /// <param name="Wiring">The wiring at ring A, position A; empty for the rewirable UKW-D.</param>
    /// <param name="Rewirable">Whether the wiring is plugged from the key sheet (UKW-D).</param>
    public record ReflectorDto(string Name, string Wiring, bool Rewirable);

    /// <summary>
    /// Reference data for the Enigma-Uhr.
    /// </summary>
    /// <param name="Positions">The number of dial positions (0 to <c>Positions - 1</c>).</param>
    /// <param name="Cables">The number of plug pairs the Uhr takes.</param>
    /// <param name="TensCode">Letter groups for the tens digit of the 4-letter position code (index = digit).</param>
    /// <param name="UnitsCode">Letter groups for the units digit of the position code (index = digit).</param>
    public record UhrReferenceDto(int Positions, int Cables, IReadOnlyList<string> TensCode, IReadOnlyList<string> UnitsCode);

    /// <summary>
    /// Reference data for the rewirable reflector UKW-D.
    /// </summary>
    /// <param name="PairCount">The number of plug pairs on a key sheet.</param>
    /// <param name="FixedPair">The pair that is always connected, in German notation.</param>
    /// <param name="GermanToBletchley">For German (key sheet) letters A-Z in order, the Bletchley Park letter of the
    /// same contact.</param>
    public record UkwDReferenceDto(int PairCount, string FixedPair, string GermanToBletchley);
}
