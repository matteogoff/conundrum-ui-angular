using System.ComponentModel.DataAnnotations;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// A batch of key presses on an Enigma, for <c>POST /api/v2/ciphers/enigma/keys</c>. The server keeps no session: the
    /// request carries the machine and where its wheels are, and the response says where they end up.
    /// </summary>
    public class EnigmaKeysRequest : CipherKeysRequest<EnigmaSettingDto>
    {
        /// <summary>
        /// The rotor window letters before the first key, left to right (Greek wheel first on the M4), e.g. <c>"ADU"</c>.
        /// Omit to start from the setting's own positions.
        /// </summary>
        [RegularExpression("^[A-Za-z]*$", ErrorMessage = "Positions must be letters A-Z.")]
        public string? Positions { get; set; }

        /// <summary>
        /// For a model with a settable reflector: its window letter before the first key. Omit to start from the
        /// setting's own reflector position.
        /// </summary>
        [StringLength(1, MinimumLength = 1, ErrorMessage = "The reflector position must be a single letter A-Z.")]
        [RegularExpression("^[A-Za-z]$", ErrorMessage = "The reflector position must be a single letter A-Z.")]
        public string? ReflectorPosition { get; set; }
    }

    /// <summary>
    /// The result of a batch of key presses on an Enigma.
    /// </summary>
    /// <param name="Model">The model that was typed on (<c>"Custom"</c> for a machine with its own wirings).</param>
    /// <param name="Steps">One entry per key, in order.</param>
    /// <param name="Positions">The rotor window letters after the last key, left to right. Send these with the next batch.</param>
    /// <param name="ReflectorPosition">The settable reflector's window letter after the last key; otherwise <see langword="null"/>.</param>
    public record EnigmaKeysResponse(string Model, IReadOnlyList<EnigmaKeyStepDto> Steps, string Positions, char? ReflectorPosition);

    /// <summary>
    /// One key press.
    /// </summary>
    /// <param name="Input">The key pressed.</param>
    /// <param name="Output">The lamp that lit (the key itself for a bypass character).</param>
    /// <param name="Positions">The rotor window letters after this key, left to right.</param>
    /// <param name="ReflectorPosition">The settable reflector's window letter after this key; otherwise <see langword="null"/>.</param>
    /// <param name="SteppedRotors">Indices (left to right) of the rotors that moved before the signal passed.</param>
    /// <param name="DoubleStep">Whether the middle rotor double-stepped.</param>
    /// <param name="ReflectorStepped">Whether the reflector moved.</param>
    /// <param name="Path">The signal path, stage by stage; empty for a bypass character.</param>
    public record EnigmaKeyStepDto(
        char Input,
        char Output,
        string Positions,
        char? ReflectorPosition,
        IReadOnlyList<int> SteppedRotors,
        bool DoubleStep,
        bool ReflectorStepped,
        IReadOnlyList<SignalStageDto> Path);

    /// <summary>
    /// One stage of the signal path: the letter the signal has reached after passing a part.
    /// </summary>
    /// <param name="Part">The kind of part: <c>"Plugboard"</c>, <c>"EntryWheel"</c>, <c>"Rotor"</c> or <c>"Reflector"</c>.</param>
    /// <param name="Name">The part's name, e.g. <c>"II"</c> or <c>"B"</c>.</param>
    /// <param name="Slot">For a rotor, its index left to right; otherwise <see langword="null"/>.</param>
    /// <param name="Letter">The letter after the part.</param>
    /// <param name="Returning">Whether this stage is on the way back from the reflector.</param>
    public record SignalStageDto(string Part, string Name, int? Slot, char Letter, bool Returning);
}
