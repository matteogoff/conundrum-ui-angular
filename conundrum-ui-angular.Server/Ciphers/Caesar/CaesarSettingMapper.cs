using System.Diagnostics.CodeAnalysis;
using conundrum_ui_angular.Server.Models;
using Conundrum.Caesar;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Caesar
{
    /// <summary>
    /// Maps between <see cref="CaesarSettingDto"/> and the Core <see cref="CaesarMachineSetting"/>.
    /// </summary>
    public sealed class CaesarSettingMapper : ICipherSettingMapper
    {
        CipherSettingDto ICipherSettingMapper.ToDto(CipherSetting setting) => ToDto((CaesarMachineSetting)setting);

        bool ICipherSettingMapper.TryToDomain(CipherSettingDto dto, [NotNullWhen(true)] out CipherSetting? setting, out IReadOnlyList<string> errors)
        {
            var valid = TryToDomain((CaesarSettingDto)dto, out var caesar, out errors);
            setting = caesar;
            return valid;
        }

        // Nothing to do: a document from before there was a step is read with the model's default, 1.
        CipherSetting ICipherSettingMapper.Upgrade(CipherSetting setting) => setting;

        /// <summary>
        /// Maps a domain setting to its wire shape.
        /// </summary>
        public static CaesarSettingDto ToDto(CaesarMachineSetting setting)
        {
            return new CaesarSettingDto(
                setting.Id,
                setting.Date,
                setting.Type,
                setting.Name,
                setting.Summary,
                new string(setting.BypassCharacters.ToArray()),
                setting.Map,
                setting.StartingPosition.ToString(),
                setting.Revision,
                setting.Step);
        }

        /// <summary>
        /// Maps a wire shape to a domain setting and validates it with <see cref="CaesarSettingValidator"/>.
        /// </summary>
        /// <param name="dto">The incoming setting.</param>
        /// <param name="setting">The mapped setting, or <see langword="null"/> when there are errors.</param>
        /// <param name="errors">Validation errors; empty when <paramref name="setting"/> is valid.</param>
        /// <returns><see langword="true"/> if the setting is valid.</returns>
        public static bool TryToDomain(CaesarSettingDto dto, [NotNullWhen(true)] out CaesarMachineSetting? setting, out IReadOnlyList<string> errors)
        {
            var candidate = new CaesarMachineSetting
            {
                Id = dto.Id,
                Date = dto.Date,
                Type = IsCaesar(dto.Type) ? CaesarMachineSetting.MachineType : dto.Type!,
                Name = dto.Name,
                Summary = dto.Summary,
                Revision = dto.Revision ?? 1,
                BypassCharacters = (dto.BypassCharacters ?? string.Empty).ToList(),
                Map = dto.Map,
                // Anything but one character becomes a value the validator refuses.
                StartingPosition = dto.StartingPosition is { Length: 1 } start ? start[0] : default,
                Step = dto.Step ?? CaesarMachineSetting.DefaultStep,
            };

            errors = CaesarSettingValidator.Validate(candidate);
            setting = errors.Count == 0 ? candidate : null;
            return setting != null;
        }

        // A type matches in any case but is stored in the canonical one. Anything else is left for the validator to refuse.
        private static bool IsCaesar(string? type)
            => string.IsNullOrEmpty(type) || type.Equals(CaesarMachineSetting.MachineType, StringComparison.OrdinalIgnoreCase);
    }
}
