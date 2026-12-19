using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Caesar;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers.Caesar
{
    /// <summary>
    /// Presses keys on a Caesar machine, in either direction, and reports the letter and the position for each key.
    /// </summary>
    public sealed class CaesarKeysHandler : CipherKeysHandler<CaesarKeysRequest, CaesarSettingDto, CaesarMachineSetting>
    {
        private readonly ILogger<CaesarKeysHandler> _logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="CaesarKeysHandler"/> class.
        /// </summary>
        public CaesarKeysHandler(ICipherSettingsRepository repository, CipherSettingMapper mapper, ICurrentUser currentUser, TimeProvider time, ILogger<CaesarKeysHandler> logger)
            : base(repository, mapper, currentUser, time)
        {
            _logger = logger;
        }

        /// <inheritdoc />
        protected override CipherKeysResult Press(CaesarMachineSetting setting, CaesarKeysRequest request)
        {
            if (request.Position is { } position)
            {
                setting.StartingPosition = char.ToUpperInvariant(position[0]);
            }

            CaesarMachine machine;
            try
            {
                machine = new CaesarMachine(setting);
            }
            catch (ArgumentException ex)
            {
                // A stored setting that was valid under older rules, for example.
                return new CipherKeysResult.Invalid("setting", ex.Message);
            }

            Func<char, char> press = request.Direction == CaesarKeysRequest.Decrypt ? machine.Decode : machine.Encode;
            var steps = new List<CaesarKeyStepDto>(request.Input.Length);
            try
            {
                foreach (var key in request.Input.ToUpperInvariant())
                {
                    var output = press(key);
                    steps.Add(new CaesarKeyStepDto(key, output, machine.Position));
                }
            }
            catch (ArgumentException ex)
            {
                return new CipherKeysResult.Invalid("input", ex.Message);
            }

            _logger.LogDebug("Pressed {Count} keys on a Caesar machine with setting {CipherSettingId}", steps.Count, request.CipherSettingId ?? "inline");
            return new CipherKeysResult.Pressed(new CaesarKeysResponse(steps, machine.Position));
        }
    }
}
