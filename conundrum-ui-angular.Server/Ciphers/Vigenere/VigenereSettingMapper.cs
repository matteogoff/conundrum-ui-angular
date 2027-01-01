using System.Diagnostics.CodeAnalysis;
using conundrum_ui_angular.Server.Models;
using Conundrum.Model;
using Conundrum.Vigenere;

namespace conundrum_ui_angular.Server.Ciphers.Vigenere
{
    /// <summary>
    /// Maps between <see cref="VigenereSettingDto"/> and the Core <see cref="VigenereMachineSetting"/>.
    /// </summary>
    public sealed class VigenereSettingMapper : ICipherSettingMapper
    {
        CipherSettingDto ICipherSettingMapper.ToDto(CipherSetting setting) => ToDto((VigenereMachineSetting)setting);

        bool ICipherSettingMapper.TryToDomain(CipherSettingDto dto, [NotNullWhen(true)] out CipherSetting? setting, out IReadOnlyList<string> errors)
        {
            var valid = TryToDomain((VigenereSettingDto)dto, out var vigenere, out errors);
            setting = vigenere;
            return valid;
        }

        // There is only one stored shape so far. A setting stored before there was an alphabet has none, which is right
        // for every variant it could have had.
        CipherSetting ICipherSettingMapper.Upgrade(CipherSetting setting) => setting;

        /// <summary>
        /// Maps a domain setting to its wire shape.
        /// </summary>
        public static VigenereSettingDto ToDto(VigenereMachineSetting setting)
        {
            return new VigenereSettingDto(
                setting.Id,
                setting.Date,
                setting.Type,
                setting.Name,
                setting.Summary,
                new string(setting.BypassCharacters.ToArray()),
                setting.Variant,
                setting.Key,
                setting.Revision,
                setting.Alphabet);
        }

        /// <summary>
        /// Maps a wire shape to a domain setting and validates it with <see cref="VigenereSettingValidator"/>.
        /// </summary>
        /// <param name="dto">The incoming setting.</param>
        /// <param name="setting">The mapped setting, or <see langword="null"/> when there are errors.</param>
        /// <param name="errors">Validation errors; empty when <paramref name="setting"/> is valid.</param>
        /// <returns><see langword="true"/> if the setting is valid.</returns>
        public static bool TryToDomain(VigenereSettingDto dto, [NotNullWhen(true)] out VigenereMachineSetting? setting, out IReadOnlyList<string> errors)
        {
            var candidate = new VigenereMachineSetting
            {
                Id = dto.Id,
                Date = dto.Date,
                Type = IsVigenere(dto.Type) ? VigenereMachineSetting.MachineType : dto.Type!,
                Name = dto.Name,
                Summary = dto.Summary,
                Revision = dto.Revision ?? 1,
                BypassCharacters = (dto.BypassCharacters ?? string.Empty).ToList(),
                Variant = dto.Variant,
                Key = dto.Key,
                Alphabet = string.IsNullOrEmpty(dto.Alphabet) ? null : dto.Alphabet,
            };

            errors = VigenereSettingValidator.Validate(candidate);
            setting = errors.Count == 0 ? candidate : null;
            return setting != null;
        }

        // A type matches in any case but is stored in the canonical one. Anything else is left for the validator to refuse.
        private static bool IsVigenere(string? type)
            => string.IsNullOrEmpty(type) || type.Equals(VigenereMachineSetting.MachineType, StringComparison.OrdinalIgnoreCase);
    }
}
