namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of an Enigma setting. Mirrors <c>EnigmaMachineSetting</c> in the client's
    /// <c>@conundrum/shared-domain</c> models (JSON is camelCase).
    /// </summary>
    /// <remarks>
    /// The API always answers with the current shape: <see cref="Model"/> set and the rotors left to right. A request
    /// without <see cref="Model"/> is read as the legacy shape (rotors right to left, fast rotor first) and stored as a
    /// <c>"Custom"</c> machine with its rotors reversed.
    /// </remarks>
    /// <param name="Id">The MongoDB ObjectId as a hex string; <see langword="null"/> until persisted.</param>
    /// <param name="Date">The date the setting was last used.</param>
    /// <param name="Type">The cipher type, <c>"Enigma"</c>.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Summary">An optional description.</param>
    /// <param name="BypassCharacters">Characters passed through unencoded, as a single string (e.g. <c>" -"</c>).</param>
    /// <param name="Rotors">The rotors, left to right (slow to fast); on the M4 the Greek wheel comes first.</param>
    /// <param name="Reflector">The reflector.</param>
    /// <param name="Plugboard">Plugboard pairs, e.g. <c>["AB", "CD"]</c>. With an Enigma-Uhr the order is the cabling order.</param>
    /// <param name="Model">The machine model id from <c>GET /api/v2/ciphers/enigma/catalog</c>, or <c>"Custom"</c> for a machine
    /// whose wirings are all given in the setting.</param>
    /// <param name="Uhr">The Enigma-Uhr attached to the plugboard, or <see langword="null"/> for none.</param>
    /// <param name="Revision">The edit count, starting at 1. Send back the revision you loaded when saving: a stale one
    /// is refused with 409. Ignored on create.</param>
    public record EnigmaSettingDto(
        string? Id,
        DateOnly Date,
        string? Type,
        string Name,
        string? Summary,
        string? BypassCharacters,
        List<RotorSettingDto> Rotors,
        ReflectorSettingDto Reflector,
        List<string>? Plugboard,
        string? Model = null,
        UhrSettingDto? Uhr = null,
        int? Revision = null)
        : CipherSettingDto(Id, Date, Type, Name, Summary, BypassCharacters, Revision);

    /// <summary>
    /// Wire shape of a rotor setting.
    /// </summary>
    /// <param name="Name">The rotor name, e.g. <c>"I"</c> or <c>"Beta"</c>.</param>
    /// <param name="StartingPosition">A single letter A-Z.</param>
    /// <param name="Position">The saved 0-based position, or <see langword="null"/> to start at <paramref name="StartingPosition"/>.</param>
    /// <param name="RingSetting">The ring setting, 0-25 (0 is ring A).</param>
    /// <param name="Map">The 26-letter wiring. Optional for a catalog model, which supplies it.</param>
    /// <param name="Notches">The turnover letters. Optional for a catalog model, which supplies them.</param>
    public record RotorSettingDto(
        string Name,
        string StartingPosition,
        int? Position,
        int RingSetting,
        string? Map = null,
        string? Notches = null);

    /// <summary>
    /// Wire shape of a reflector setting.
    /// </summary>
    /// <param name="Map">The 26-letter paired wiring. Optional for a catalog model, which supplies it.</param>
    /// <param name="Name">The reflector name, e.g. <c>"B"</c>, <c>"C-thin"</c> or <c>"D"</c>.</param>
    /// <param name="StartingPosition">For a settable reflector, its start letter; <c>"A"</c> when omitted.</param>
    /// <param name="Position">For a settable reflector, its saved 0-based position, or <see langword="null"/> to start
    /// at <paramref name="StartingPosition"/>.</param>
    /// <param name="RingSetting">For a settable reflector, its ring setting, 0-25.</param>
    /// <param name="Pairs">For the rewirable UKW-D, its twelve plug pairs in German notation (J-Y is implied).</param>
    public record ReflectorSettingDto(
        string? Map,
        string Name,
        string? StartingPosition = null,
        int? Position = null,
        int RingSetting = 0,
        List<string>? Pairs = null);

    /// <summary>
    /// Wire shape of an Enigma-Uhr setting.
    /// </summary>
    /// <param name="Position">The dial position, 0-39. Position 0 behaves like ordinary plugboard cables.</param>
    public record UhrSettingDto(int Position);
}
