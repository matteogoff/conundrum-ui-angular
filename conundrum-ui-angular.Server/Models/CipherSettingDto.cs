namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of an Enigma cipher setting. Mirrors <c>EnigmaMachineSetting</c> in the client's
    /// <c>@conundrum/shared-domain</c> models (JSON is camelCase).
    /// </summary>
    /// <param name="Id">The MongoDB ObjectId as a hex string; <see langword="null"/> until persisted.</param>
    /// <param name="Date">The date the setting was last used.</param>
    /// <param name="Type">The cipher discriminator; only <c>"Enigma"</c> is supported by the API.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Summary">An optional description.</param>
    /// <param name="BypassCharacters">Characters passed through unencoded, as a single string (e.g. <c>" -"</c>).</param>
    /// <param name="Rotors">The rotors, in signal order.</param>
    /// <param name="Reflector">The reflector.</param>
    /// <param name="Plugboard">Plugboard pairs, e.g. <c>["AB", "CD"]</c>.</param>
    public record CipherSettingDto(
        string? Id,
        DateOnly Date,
        string? Type,
        string Name,
        string? Summary,
        string? BypassCharacters,
        List<RotorSettingDto> Rotors,
        ReflectorSettingDto Reflector,
        List<string>? Plugboard);

    /// <summary>
    /// Wire shape of a rotor setting.
    /// </summary>
    /// <param name="Name">The rotor name, e.g. <c>"I"</c>.</param>
    /// <param name="StartingPosition">A single letter A-Z.</param>
    /// <param name="Position">The saved 0-based position, or <see langword="null"/> to start at <paramref name="StartingPosition"/>.</param>
    /// <param name="RingSetting">The ring setting, 0-25 (not yet applied by the engine).</param>
    /// <param name="Map">The 26-letter wiring.</param>
    /// <param name="Notches">The turnover letters.</param>
    public record RotorSettingDto(
        string Name,
        string StartingPosition,
        int? Position,
        int RingSetting,
        string Map,
        string Notches);

    /// <summary>
    /// Wire shape of a reflector setting.
    /// </summary>
    /// <param name="Map">The 26-letter paired wiring.</param>
    /// <param name="Name">The reflector name.</param>
    public record ReflectorSettingDto(string Map, string Name);
}
