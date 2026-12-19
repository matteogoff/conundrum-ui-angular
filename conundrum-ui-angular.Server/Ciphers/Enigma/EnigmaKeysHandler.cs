using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Enigma;
using Conundrum.Enigma.Catalog;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Enigma
{
    /// <summary>
    /// Presses keys on an Enigma and reports, for each key, the lamp, the wheel positions, what stepped and the signal
    /// path.
    /// </summary>
    public sealed class EnigmaKeysHandler : CipherKeysHandler<EnigmaKeysRequest, EnigmaSettingDto, EnigmaMachineSetting>
    {
        private readonly ILogger<EnigmaKeysHandler> _logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="EnigmaKeysHandler"/> class.
        /// </summary>
        public EnigmaKeysHandler(ICipherSettingsRepository repository, CipherSettingMapper mapper, ICurrentUser currentUser, TimeProvider time, ILogger<EnigmaKeysHandler> logger)
            : base(repository, mapper, currentUser, time)
        {
            _logger = logger;
        }

        /// <inheritdoc />
        protected override CipherKeysResult Press(EnigmaMachineSetting setting, EnigmaKeysRequest request)
        {
            if (ApplyPositions(setting, request) is { } positionError)
            {
                return positionError;
            }

            EnigmaMachine machine;
            try
            {
                machine = new EnigmaMachine(setting);
            }
            catch (ArgumentException ex)
            {
                // A stored setting that was valid under older rules, for example.
                return new CipherKeysResult.Invalid("setting", ex.Message);
            }

            var steps = new List<EnigmaKeyStepDto>(request.Input.Length);
            try
            {
                foreach (var key in request.Input.ToUpperInvariant())
                {
                    steps.Add(ToDto(machine.EncodeTraced(key)));
                }
            }
            catch (ArgumentException ex)
            {
                return new CipherKeysResult.Invalid("input", ex.Message);
            }

            _logger.LogDebug("Pressed {Count} keys on a {Model} with setting {CipherSettingId}", steps.Count, machine.Model, request.CipherSettingId ?? "inline");
            return new CipherKeysResult.Pressed(new EnigmaKeysResponse(machine.Model, steps, machine.Positions, machine.ReflectorPosition));
        }

        /// <summary>
        /// Moves the wheels to the positions in the request, if it gives any.
        /// </summary>
        /// <returns>The first problem, or <see langword="null"/>.</returns>
        private static CipherKeysResult.Invalid? ApplyPositions(EnigmaMachineSetting setting, EnigmaKeysRequest request)
        {
            if (request.Positions is { } positions)
            {
                if (positions.Length != setting.Rotors.Count)
                {
                    return new("positions", $"Positions needs one letter per wheel: {setting.Rotors.Count} for this machine.");
                }
                for (int i = 0; i < positions.Length; i++)
                {
                    setting.Rotors[i].Position = char.ToUpperInvariant(positions[i]) - 'A';
                }
            }

            if (request.ReflectorPosition is { } reflectorPosition)
            {
                if (EnigmaCatalog.Find(setting.Model)?.ReflectorSettable != true)
                {
                    return new("reflectorPosition", "This machine's reflector can't be set to a position.");
                }
                setting.Reflector.Position = char.ToUpperInvariant(reflectorPosition[0]) - 'A';
            }
            return null;
        }

        private static EnigmaKeyStepDto ToDto(EncodeStep step)
        {
            return new EnigmaKeyStepDto(
                step.Input,
                step.Output,
                step.Positions,
                step.ReflectorPosition,
                step.Stepping.SteppedRotors,
                step.Stepping.DoubleStep,
                step.Stepping.ReflectorStepped,
                step.Path.Select(s => new SignalStageDto(s.Part.ToString(), s.Name, s.Slot, s.Letter, s.Returning)).ToList());
        }
    }
}
