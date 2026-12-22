using Conundrum.Caesar;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of the Caesar catalog.
    /// </summary>
    /// <param name="Presets">Ready-made ciphers to start a setting from. A new setting starts from the first.</param>
    /// <param name="Multipliers">The alphabets of the affine ciphers.</param>
    /// <param name="About">What to tell a reader about the cipher.</param>
    public record CaesarCatalogDto(IReadOnlyList<CaesarPresetDto> Presets, IReadOnlyList<CaesarMultiplierDto> Multipliers, CipherAboutDto About)
    {
        /// <summary>
        /// Builds the catalog from Core's <see cref="CaesarCatalog"/>.
        /// </summary>
        public static CaesarCatalogDto FromCore()
        {
            return new CaesarCatalogDto(
                CaesarCatalog.Presets.Select(p => new CaesarPresetDto(p.Name, p.Description, p.Map, p.StartingPosition.ToString(), p.Step)).ToList(),
                CaesarCatalog.Multipliers.Select(m => new CaesarMultiplierDto(m.Multiplier, m.Map)).ToList(),
                CipherAboutDto.From(CaesarCatalog.About));
        }
    }

    /// <summary>
    /// Wire shape of one ready-made Caesar cipher.
    /// </summary>
    /// <param name="Name">The display name.</param>
    /// <param name="Description">What it does.</param>
    /// <param name="Map">The value for <see cref="CaesarSettingDto.Map"/>.</param>
    /// <param name="StartingPosition">The value for <see cref="CaesarSettingDto.StartingPosition"/>.</param>
    /// <param name="Step">The value for <see cref="CaesarSettingDto.Step"/>.</param>
    public record CaesarPresetDto(string Name, string Description, string Map, string StartingPosition, int Step);

    /// <summary>
    /// Wire shape of the alphabet of an affine cipher, <c>ax + b</c>. Use it with a step of 0. The shift comes before
    /// the map, so the starting position numbered <c>s</c> gives <c>b = as</c>.
    /// </summary>
    /// <param name="Multiplier">The <c>a</c>.</param>
    /// <param name="Map">The value for <see cref="CaesarSettingDto.Map"/>.</param>
    public record CaesarMultiplierDto(int Multiplier, string Map);
}
