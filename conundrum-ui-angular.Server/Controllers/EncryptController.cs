using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Crypto;
using Conundrum.Enigma;
using Conundrum.Model;
using Microsoft.AspNetCore.Mvc;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// Encodes messages on an Enigma. Encoding is stateless: every request starts from the setting's starting positions,
    /// so decoding is the same call with the ciphertext as input. Stored settings must belong to the signed-in user.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class EncryptController : ControllerBase
    {
        private readonly ILogger<EncryptController> _logger;
        private readonly ICipherSettingsRepository _repository;
        private readonly ICurrentUser _currentUser;
        private readonly TimeProvider _time;

        public EncryptController(ILogger<EncryptController> logger, ICipherSettingsRepository repository, ICurrentUser currentUser, TimeProvider time)
        {
            _logger = logger;
            _repository = repository;
            _currentUser = currentUser;
            _time = time;
        }

        /// <summary>
        /// Encodes <see cref="EncodeRequest.Input"/> with the stored setting <see cref="EncodeRequest.CipherSettingId"/>,
        /// or the one-rotor preset when no id is given. Using a stored setting records today as its last-used date.
        /// </summary>
        [HttpPost]
        public async Task<ActionResult<EncodeResponse>> Encode(EncodeRequest request, CancellationToken cancellationToken)
        {
            ICipherMachine cipher;
            if (string.IsNullOrEmpty(request.CipherSettingId))
            {
                cipher = EnigmaMachineFactory.Create(EnigmaPreset.OneRotor);
            }
            else
            {
                var setting = await _repository.GetAsync(_currentUser.Id, request.CipherSettingId, cancellationToken);
                if (setting is null)
                {
                    return NotFound();
                }
                if (setting is not EnigmaMachineSetting enigma)
                {
                    return Invalid("cipherSettingId", $"This endpoint only takes Enigma settings, not '{setting.Type}'.");
                }
                cipher = new EnigmaMachine(enigma);
            }

            string output;
            try
            {
                output = new string(request.Input.ToUpperInvariant().Select(cipher.Encode).ToArray());
            }
            catch (ArgumentException ex)
            {
                return Invalid("input", ex.Message);
            }

            if (!string.IsNullOrEmpty(request.CipherSettingId))
            {
                var today = DateOnly.FromDateTime(_time.GetUtcNow().UtcDateTime);
                await _repository.TouchAsync(_currentUser.Id, request.CipherSettingId, today, cancellationToken);
            }

            _logger.LogDebug("Encoded {Length} characters with setting {CipherSettingId}", request.Input.Length, request.CipherSettingId ?? "preset");
            return new EncodeResponse
            {
                Input = request.Input,
                Output = output,
                Positions = cipher.GetPositions()
            };
        }

        private ActionResult Invalid(string field, string error)
        {
            return ValidationProblem(new ValidationProblemDetails(new Dictionary<string, string[]> { [field] = new[] { error } })
            {
                Status = StatusCodes.Status400BadRequest
            });
        }
    }
}
