namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of a Caesar setting.
    /// </summary>
    /// <param name="Id">The MongoDB ObjectId as a hex string; <see langword="null"/> until persisted.</param>
    /// <param name="Date">The date the setting was last used.</param>
    /// <param name="Type">The cipher type, <c>"Caesar"</c>.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Summary">An optional description.</param>
    /// <param name="BypassCharacters">Characters passed through unencoded, as a single string (e.g. <c>" -"</c>). They
    /// can't be letters A-Z.</param>
    /// <param name="Map">The substitution alphabet: each letter A-Z exactly once.</param>
    /// <param name="StartingPosition">A single letter A-Z: how far the alphabet is shifted before the first key moves it
    /// on. <c>"A"</c> is no shift.</param>
    /// <param name="Revision">The edit count, starting at 1. Send back the revision you loaded when saving: a stale one
    /// is refused with 409. Ignored on create.</param>
    public record CaesarSettingDto(
        string? Id,
        DateOnly Date,
        string? Type,
        string Name,
        string? Summary,
        string? BypassCharacters,
        string Map,
        string StartingPosition,
        int? Revision = null)
        : CipherSettingDto(Id, Date, Type, Name, Summary, BypassCharacters, Revision);
}
