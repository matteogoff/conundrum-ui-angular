using Conundrum.Caesar;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of the Caesar catalog.
    /// </summary>
    /// <param name="Presets">Ready-made alphabets to start a setting from.</param>
    public record CaesarCatalogDto(IReadOnlyList<CaesarPresetDto> Presets)
    {
        /// <summary>
        /// Builds the catalog from Core's <see cref="CaesarCatalog"/>.
        /// </summary>
        public static CaesarCatalogDto FromCore()
        {
            return new CaesarCatalogDto(CaesarCatalog.Presets
                .Select(p => new CaesarPresetDto(p.Name, p.Description, p.Map, p.StartingPosition.ToString()))
                .ToList());
        }
    }

    /// <summary>
    /// Wire shape of one ready-made Caesar alphabet.
    /// </summary>
    /// <param name="Name">The display name.</param>
    /// <param name="Description">What it does.</param>
    /// <param name="Map">The value for <see cref="CaesarSettingDto.Map"/>.</param>
    /// <param name="StartingPosition">The value for <see cref="CaesarSettingDto.StartingPosition"/>.</param>
    public record CaesarPresetDto(string Name, string Description, string Map, string StartingPosition);
}
