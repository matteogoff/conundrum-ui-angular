namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of the Caesar catalog.
    /// </summary>
    /// <param name="Presets">Ready-made alphabets to start a setting from.</param>
    public record CaesarCatalogDto(IReadOnlyList<CaesarPresetDto> Presets);

    /// <summary>
    /// Wire shape of one ready-made Caesar alphabet.
    /// </summary>
    /// <param name="Name">The display name.</param>
    /// <param name="Description">What it does.</param>
    /// <param name="Map">The value for <see cref="CaesarSettingDto.Map"/>.</param>
    /// <param name="StartingPosition">The value for <see cref="CaesarSettingDto.StartingPosition"/>.</param>
    public record CaesarPresetDto(string Name, string Description, string Map, string StartingPosition);
}
