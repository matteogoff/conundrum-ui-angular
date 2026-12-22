using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Model;
using Conundrum.Vigenere;

namespace conundrum_ui_angular.Server.Ciphers.Vigenere
{
    /// <summary>
    /// Presses keys on a Vigenère machine, in either direction, and reports the letter and the upcoming key for each.
    /// </summary>
    public sealed class VigenereKeysHandler : CipherKeysHandler<VigenereKeysRequest, VigenereSettingDto, VigenereMachineSetting>
    {
        private readonly ILogger<VigenereKeysHandler> _logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="VigenereKeysHandler"/> class.
        /// </summary>
        public VigenereKeysHandler(ICipherSettingsRepository repository, CipherSettingMapper mapper, ICurrentUser currentUser, TimeProvider time, ILogger<VigenereKeysHandler> logger)
            : base(repository, mapper, currentUser, time)
        {
            _logger = logger;
        }

        /// <inheritdoc />
        protected override CipherKeysResult Press(VigenereMachineSetting setting, VigenereKeysRequest request)
        {
            VigenereMachine machine;
            var field = "setting";
            try
            {
                // A stored setting may have been valid under older rules, for example.
                machine = new VigenereMachine(setting);
                if (request.UpcomingKey is { } upcomingKey)
                {
                    field = "upcomingKey";
                    setting.Key = upcomingKey.ToUpperInvariant();
                    machine = new VigenereMachine(setting);
                }
            }
            catch (ArgumentException ex)
            {
                return new CipherKeysResult.Invalid(field, ex.Message);
            }

            Func<char, char> press = request.Direction == VigenereKeysRequest.Decrypt ? machine.Decode : machine.Encode;
            var steps = new List<VigenereKeyStepDto>(request.Input.Length);
            try
            {
                foreach (var key in request.Input.ToUpperInvariant())
                {
                    var output = press(key);
                    steps.Add(new VigenereKeyStepDto(key, output, machine.UpcomingKey));
                }
            }
            catch (ArgumentException ex)
            {
                return new CipherKeysResult.Invalid("input", ex.Message);
            }

            _logger.LogDebug("Pressed {Count} keys on a Vigenère machine with setting {CipherSettingId}", steps.Count, request.CipherSettingId ?? "inline");
            return new CipherKeysResult.Pressed(new VigenereKeysResponse(steps, machine.UpcomingKey));
        }
    }
}
