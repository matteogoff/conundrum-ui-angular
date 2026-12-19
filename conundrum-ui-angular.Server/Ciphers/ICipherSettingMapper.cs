using System.Diagnostics.CodeAnalysis;
using conundrum_ui_angular.Server.Models;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Maps one cipher type's settings between the wire and the domain, validating them on the way in with Core's
    /// validator for the type. Registered as a keyed singleton per type; callers use <see cref="CipherSettingMapper"/>,
    /// which picks the right one.
    /// </summary>
    public interface ICipherSettingMapper
    {
        /// <summary>
        /// Maps a domain setting to its wire shape, upgrading it first if it was stored in an older shape.
        /// </summary>
        CipherSettingDto ToDto(CipherSetting setting);

        /// <summary>
        /// Maps a wire setting to the domain and validates it.
        /// </summary>
        /// <param name="dto">The incoming setting.</param>
        /// <param name="setting">The setting in the current shape, or <see langword="null"/> when there are errors.</param>
        /// <param name="errors">Validation errors; empty when the setting is valid.</param>
        /// <returns><see langword="true"/> if the setting is valid.</returns>
        bool TryToDomain(CipherSettingDto dto, [NotNullWhen(true)] out CipherSetting? setting, out IReadOnlyList<string> errors);

        /// <summary>
        /// Brings a stored setting up to the current shape. Returns the same instance when it already is.
        /// </summary>
        CipherSetting Upgrade(CipherSetting setting);
    }
}
