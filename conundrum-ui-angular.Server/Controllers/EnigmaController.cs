using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Enigma;
using Conundrum.Enigma.Catalog;
using Conundrum.Model;
using Microsoft.AspNetCore.Mvc;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// Version 2 of the Enigma API: the model catalog, and stateless key presses with a traced signal path.
    /// </summary>
    [ApiController]
    [Route("api/v2/enigma")]
    public class EnigmaController : ControllerBase
    {
        // The catalog is fixed for the life of the process.
        private static readonly EnigmaCatalogDto Catalog = EnigmaCatalogDto.FromCore();

        private readonly ICipherSettingsRepository _repository;
        private readonly ICurrentUser _currentUser;
        private readonly TimeProvider _time;
        private readonly ILogger<EnigmaController> _logger;

        public EnigmaController(ICipherSettingsRepository repository, ICurrentUser currentUser, TimeProvider time, ILogger<EnigmaController> logger)
        {
            _repository = repository;
            _currentUser = currentUser;
            _time = time;
            _logger = logger;
        }

        /// <summary>
        /// Lists every Enigma model with its rotors, Greek wheels and reflectors, plus the Enigma-Uhr and UKW-D
        /// reference tables. The data only changes with a new server version, so clients may cache it.
        /// </summary>
        [HttpGet("catalog")]
        [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Client)]
        public ActionResult<EnigmaCatalogDto> GetCatalog() => Catalog;

        /// <summary>
        /// Presses keys on a machine and reports, for each key, the lamp, the wheel positions, what stepped and the
        /// signal path. The server keeps nothing between calls: send the returned positions with the next batch.
        /// </summary>
        /// <remarks>
        /// Typing on a stored setting records today as its last-used date, but doesn't change its revision.
        /// </remarks>
        /// <response code="400">The setting, positions or input are invalid.</response>
        /// <response code="404">The stored setting doesn't exist or belongs to someone else.</response>
        /// <response code="409">The stored setting has been saved since <see cref="KeysRequest.Revision"/>.</response>
        [HttpPost("keys")]
        public async Task<ActionResult<KeysResponse>> Keys(KeysRequest request, CancellationToken cancellationToken)
        {
            if ((request.Setting is null) == string.IsNullOrEmpty(request.CipherSettingId))
            {
                return Invalid("setting", "Give either a setting or a cipherSettingId, but not both.");
            }

            EnigmaMachineSetting setting;
            EnigmaMachineSetting? stored = null;
            if (request.Setting is not null)
            {
                if (!CipherSettingMapper.TryToDomain(request.Setting, out var inline, out var errors))
                {
                    return Invalid("setting", errors.ToArray());
                }
                setting = inline!;
            }
            else
            {
                stored = await _repository.GetAsync(_currentUser.Id, request.CipherSettingId!, cancellationToken);
                if (stored is null)
                {
                    return NotFound();
                }
                if (request.Revision is int revision && revision != stored.Revision)
                {
                    var conflict = new ProblemDetails
                    {
                        Title = "Setting changed",
                        Detail = $"This setting is now at revision {stored.Revision}. Load it again to type on the saved version.",
                        Status = StatusCodes.Status409Conflict,
                    };
                    conflict.Extensions["revision"] = stored.Revision;
                    return Conflict(conflict);
                }
                setting = EnigmaSettingUpgrader.Upgrade(stored);
            }

            var positionError = ApplyPositions(setting, request);
            if (positionError is not null)
            {
                return Invalid(positionError.Value.Key, positionError.Value.Message);
            }

            EnigmaMachine machine;
            try
            {
                machine = new EnigmaMachine(setting);
            }
            catch (ArgumentException ex)
            {
                // A stored setting that was valid under older rules, for example.
                return Invalid("setting", ex.Message);
            }

            var steps = new List<KeyStepDto>(request.Input.Length);
            try
            {
                foreach (var key in request.Input.ToUpperInvariant())
                {
                    steps.Add(ToDto(machine.EncodeTraced(key)));
                }
            }
            catch (ArgumentException ex)
            {
                return Invalid("input", ex.Message);
            }

            if (stored is not null)
            {
                var today = DateOnly.FromDateTime(_time.GetUtcNow().UtcDateTime);
                if (stored.Date < today)
                {
                    await _repository.TouchAsync(_currentUser.Id, stored.Id!, today, cancellationToken);
                }
            }

            _logger.LogDebug("Pressed {Count} keys on a {Model} with setting {CipherSettingId}", steps.Count, machine.Model, request.CipherSettingId ?? "inline");
            return new KeysResponse(machine.Model, steps, machine.Positions, machine.ReflectorPosition);
        }

        /// <summary>
        /// Moves the wheels to the positions in the request, if it gives any.
        /// </summary>
        /// <returns>The field and message of the first problem, or <see langword="null"/>.</returns>
        private static (string Key, string Message)? ApplyPositions(EnigmaMachineSetting setting, KeysRequest request)
        {
            if (request.Positions is { } positions)
            {
                if (positions.Length != setting.Rotors.Count)
                {
                    return ("positions", $"Positions needs one letter per wheel: {setting.Rotors.Count} for this machine.");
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
                    return ("reflectorPosition", "This machine's reflector can't be set to a position.");
                }
                setting.Reflector.Position = char.ToUpperInvariant(reflectorPosition[0]) - 'A';
            }
            return null;
        }

        private static KeyStepDto ToDto(EncodeStep step)
        {
            return new KeyStepDto(
                step.Input,
                step.Output,
                step.Positions,
                step.ReflectorPosition,
                step.Stepping.SteppedRotors,
                step.Stepping.DoubleStep,
                step.Stepping.ReflectorStepped,
                step.Path.Select(s => new SignalStageDto(s.Part.ToString(), s.Name, s.Slot, s.Letter, s.Returning)).ToList());
        }

        private ActionResult Invalid(string field, params string[] errors)
        {
            return ValidationProblem(new ValidationProblemDetails(new Dictionary<string, string[]> { [field] = errors })
            {
                Status = StatusCodes.Status400BadRequest
            });
        }
    }
}
