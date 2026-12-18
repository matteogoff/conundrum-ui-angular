namespace Conundrum.E2E.Shared.Api
{
    /// <summary>
    /// The API's cipher setting JSON shape, redeclared here so the suites stay black-box
    /// (no reference to the server project).
    /// </summary>
    public sealed record CipherSetting(
        string? Id,
        DateOnly Date,
        string? Type,
        string Name,
        string? Summary,
        string? BypassCharacters,
        List<RotorSetting> Rotors,
        ReflectorSetting Reflector,
        List<string>? Plugboard,
        string? Model = null,
        int? Revision = null);

    /// <summary>
    /// A rotor within a <see cref="CipherSetting"/>.
    /// </summary>
    public sealed record RotorSetting(
        string Name,
        string StartingPosition,
        int? Position,
        int RingSetting,
        string Map,
        string Notches);

    /// <summary>
    /// The reflector within a <see cref="CipherSetting"/>.
    /// </summary>
    public sealed record ReflectorSetting(string Map, string Name);
}
