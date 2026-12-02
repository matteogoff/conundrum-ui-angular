using Conundrum.Enigma;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Maps between <see cref="CipherSettingDto"/> and the Core <see cref="EnigmaMachineSetting"/>.
    /// </summary>
    public static class CipherSettingMapper
    {
        /// <summary>
        /// Maps a domain setting to its wire shape.
        /// </summary>
        public static CipherSettingDto ToDto(EnigmaMachineSetting setting)
        {
            return new CipherSettingDto(
                setting.Id,
                setting.Date,
                setting.Type,
                setting.Name,
                setting.Summary,
                new string(setting.BypassCharacters.ToArray()),
                setting.Rotors.Select(r => new RotorSettingDto(
                    r.Name,
                    r.StartingPosition.ToString(),
                    r.Position,
                    r.RingSetting,
                    r.Map,
                    r.Notches)).ToList(),
                new ReflectorSettingDto(setting.Reflector.Map, setting.Reflector.Name),
                new List<string>(setting.Plugboard.Pairs));
        }

        /// <summary>
        /// Maps a wire shape to a domain setting and validates it with <see cref="EnigmaSettingValidator"/>.
        /// </summary>
        /// <param name="dto">The incoming setting.</param>
        /// <param name="setting">The mapped setting, or <see langword="null"/> when there are errors.</param>
        /// <param name="errors">Validation errors; empty when <paramref name="setting"/> is valid.</param>
        /// <returns><see langword="true"/> if the setting is valid.</returns>
        public static bool TryToDomain(CipherSettingDto dto, out EnigmaMachineSetting? setting, out IReadOnlyList<string> errors)
        {
            var shapeErrors = new List<string>();
            var rotors = new List<RotorSetting>();
            for (int i = 0; i < (dto.Rotors?.Count ?? 0); i++)
            {
                var r = dto.Rotors![i];
                if (r?.StartingPosition is not { Length: 1 })
                {
                    shapeErrors.Add($"Rotor {i + 1} starting position must be a single letter.");
                    continue;
                }
                rotors.Add(new RotorSetting
                {
                    Name = r.Name,
                    StartingPosition = r.StartingPosition[0],
                    Position = r.Position,
                    RingSetting = r.RingSetting,
                    Map = r.Map,
                    Notches = r.Notches,
                });
            }

            var candidate = new EnigmaMachineSetting
            {
                Id = dto.Id,
                Date = dto.Date,
                Type = string.IsNullOrEmpty(dto.Type) ? EnigmaMachineSetting.MachineType : dto.Type,
                Name = dto.Name,
                Summary = dto.Summary,
                BypassCharacters = (dto.BypassCharacters ?? string.Empty).ToList(),
                Rotors = rotors,
                Reflector = dto.Reflector is null ? null! : new ReflectorSetting { Map = dto.Reflector.Map, Name = dto.Reflector.Name },
                Plugboard = new PlugBoardSetting { Pairs = dto.Plugboard ?? new List<string>() },
            };

            errors = shapeErrors.Count > 0 ? shapeErrors : EnigmaSettingValidator.Validate(candidate);
            setting = errors.Count == 0 ? candidate : null;
            return setting != null;
        }
    }
}
