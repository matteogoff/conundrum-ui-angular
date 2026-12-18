using Conundrum.Enigma;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Maps between <see cref="CipherSettingDto"/> and the Core <see cref="EnigmaMachineSetting"/>.
    /// </summary>
    /// <remarks>
    /// Both directions produce the current shape (model set, rotors left to right): settings stored in the legacy
    /// shape are upgraded when they are read, and a request without a model is upgraded before it is stored.
    /// </remarks>
    public static class CipherSettingMapper
    {
        /// <summary>
        /// Maps a domain setting to its wire shape, upgrading a legacy setting first.
        /// </summary>
        public static CipherSettingDto ToDto(EnigmaMachineSetting setting)
        {
            var current = EnigmaSettingUpgrader.Upgrade(setting);
            var reflector = current.Reflector ?? new ReflectorSetting();
            return new CipherSettingDto(
                current.Id,
                current.Date,
                current.Type,
                current.Name,
                current.Summary,
                new string(current.BypassCharacters.ToArray()),
                current.Rotors.Select(r => new RotorSettingDto(
                    r.Name,
                    r.StartingPosition.ToString(),
                    r.Position,
                    r.RingSetting,
                    r.Map,
                    r.Notches)).ToList(),
                new ReflectorSettingDto(
                    reflector.Map,
                    reflector.Name,
                    reflector.StartingPosition.ToString(),
                    reflector.Position,
                    reflector.RingSetting,
                    new List<string>(reflector.Pairs)),
                new List<string>(current.Plugboard.Pairs),
                current.Model,
                current.Uhr is null ? null : new UhrSettingDto(current.Uhr.Position),
                current.Revision);
        }

        /// <summary>
        /// Maps a wire shape to a domain setting, validates it with <see cref="EnigmaSettingValidator"/> and upgrades a
        /// legacy (model-less) setting to the current shape.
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
                    Map = r.Map ?? string.Empty,
                    Notches = r.Notches ?? string.Empty,
                });
            }

            ReflectorSetting? reflector = null;
            if (dto.Reflector is { } rf)
            {
                if (rf.StartingPosition is not (null or { Length: 1 }))
                {
                    shapeErrors.Add("Reflector starting position must be a single letter.");
                }
                reflector = new ReflectorSetting
                {
                    Map = rf.Map ?? string.Empty,
                    Name = rf.Name,
                    StartingPosition = rf.StartingPosition is { Length: 1 } start ? start[0] : 'A',
                    Position = rf.Position,
                    RingSetting = rf.RingSetting,
                    Pairs = rf.Pairs ?? new List<string>(),
                };
            }

            var candidate = new EnigmaMachineSetting
            {
                Id = dto.Id,
                Date = dto.Date,
                Type = string.IsNullOrEmpty(dto.Type) ? EnigmaMachineSetting.MachineType : dto.Type,
                Name = dto.Name,
                Summary = dto.Summary,
                Revision = dto.Revision ?? 1,
                Model = string.IsNullOrEmpty(dto.Model) ? null : dto.Model,
                BypassCharacters = (dto.BypassCharacters ?? string.Empty).ToList(),
                Rotors = rotors,
                Reflector = reflector!,
                Plugboard = new PlugBoardSetting { Pairs = dto.Plugboard ?? new List<string>() },
                Uhr = dto.Uhr is null ? null : new UhrSetting { Position = dto.Uhr.Position },
            };

            errors = shapeErrors.Count > 0 ? shapeErrors : EnigmaSettingValidator.Validate(candidate);
            setting = errors.Count == 0 ? EnigmaSettingUpgrader.Upgrade(candidate) : null;
            return setting != null;
        }
    }
}
