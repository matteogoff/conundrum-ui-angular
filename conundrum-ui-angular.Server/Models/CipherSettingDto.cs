namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// The part of a setting's wire shape that every cipher type shares. Each type derives its own record, e.g.
    /// <see cref="EnigmaSettingDto"/>, and <see cref="Type"/> says which one a JSON object is.
    /// </summary>
    /// <param name="Id">The MongoDB ObjectId as a hex string; <see langword="null"/> until persisted.</param>
    /// <param name="Date">The date the setting was last used.</param>
    /// <param name="Type">The cipher type, one of <c>GET /api/v2/ciphers</c>. A request without it is read as
    /// <c>"Enigma"</c>, the only type before there were several.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Summary">An optional description.</param>
    /// <param name="BypassCharacters">Characters passed through unencoded, as a single string (e.g. <c>" -"</c>).</param>
    /// <param name="Revision">The edit count, starting at 1. Send back the revision you loaded when saving: a stale one
    /// is refused with 409. Ignored on create.</param>
    public abstract record CipherSettingDto(
        string? Id,
        DateOnly Date,
        string? Type,
        string Name,
        string? Summary,
        string? BypassCharacters,
        int? Revision);
}
