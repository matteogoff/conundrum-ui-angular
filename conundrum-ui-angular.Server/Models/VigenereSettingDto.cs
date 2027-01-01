namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of a Vigenère setting.
    /// </summary>
    /// <param name="Id">The MongoDB ObjectId as a hex string; <see langword="null"/> until persisted.</param>
    /// <param name="Date">The date the setting was last used.</param>
    /// <param name="Type">The cipher type, <c>"Vigenere"</c>.</param>
    /// <param name="Name">The display name.</param>
    /// <param name="Summary">An optional description.</param>
    /// <param name="BypassCharacters">Characters passed through unencoded, as a single string (e.g. <c>" -"</c>). They
    /// can't be letters A-Z, and they don't use up a letter of the key.</param>
    /// <param name="Variant">The id of a variant in the catalog, such as <c>"Beaufort"</c>.</param>
    /// <param name="Key">The key: 1 to 40 of the characters the variant takes, which are the letters A-Z or, for a
    /// Gronsfeld, the digits.</param>
    /// <param name="Revision">The edit count, starting at 1. Send back the revision you loaded when saving: a stale one
    /// is refused with 409. Ignored on create.</param>
    /// <param name="Alphabet">The alphabet the cipher counts along, for a variant with a mixed alphabet such as
    /// <c>"QuagmireIII"</c>: the 26 letters A-Z, each once, in any order. Every other variant counts along A to Z and
    /// takes none, so leave it out.</param>
    public record VigenereSettingDto(
        string? Id,
        DateOnly Date,
        string? Type,
        string Name,
        string? Summary,
        string? BypassCharacters,
        string Variant,
        string Key,
        int? Revision = null,
        string? Alphabet = null)
        : CipherSettingDto(Id, Date, Type, Name, Summary, BypassCharacters, Revision);
}
