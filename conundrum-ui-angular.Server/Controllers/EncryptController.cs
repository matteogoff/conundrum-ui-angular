using conundrum_ui_angular.Server.Factories;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Crypto;
using Conundrum.Enigma;
using Microsoft.AspNetCore.Mvc;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// Encodes messages. Encoding is stateless: every request starts from the setting's starting positions,
    /// so decoding is the same call with the ciphertext as input.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    public class EncryptController : ControllerBase
    {
        private readonly ILogger<EncryptController> _logger;
        private readonly ICipherSettingsRepository _repository;

        public EncryptController(ILogger<EncryptController> logger, ICipherSettingsRepository repository)
        {
            _logger = logger;
            _repository = repository;
        }

        /// <summary>
        /// Encodes <see cref="EncodeRequest.Input"/> with the stored setting <see cref="EncodeRequest.CipherSettingId"/>,
        /// or the one-rotor preset when no id is given.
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
                var setting = await _repository.GetAsync(request.CipherSettingId, cancellationToken);
                if (setting is null)
                {
                    return NotFound();
                }
                cipher = new EnigmaMachine(setting);
            }

            string output;
            try
            {
                output = new string(request.Input.ToUpperInvariant().Select(cipher.Encode).ToArray());
            }
            catch (ArgumentException ex)
            {
                return ValidationProblem(new ValidationProblemDetails(new Dictionary<string, string[]>
                {
                    ["input"] = new[] { ex.Message }
                })
                { Status = StatusCodes.Status400BadRequest });
            }

            _logger.LogDebug("Encoded {Length} characters with setting {CipherSettingId}", request.Input.Length, request.CipherSettingId ?? "preset");
            return new EncodeResponse
            {
                Input = request.Input,
                Output = output,
                Positions = cipher.GetPositions()
            };
        }
    }
}
