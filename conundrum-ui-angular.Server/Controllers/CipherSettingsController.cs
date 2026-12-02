using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// CRUD for stored Enigma cipher settings.
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    public class CipherSettingsController : ControllerBase
    {
        private readonly ICipherSettingsRepository _repository;

        public CipherSettingsController(ICipherSettingsRepository repository)
        {
            _repository = repository;
        }

        /// <summary>
        /// Lists stored settings, ordered by name.
        /// </summary>
        /// <param name="ownerUserId">Reserved for per-user scoping once authentication exists; currently ignored.</param>
        /// <param name="cancellationToken">The request cancellation token.</param>
        [HttpGet]
        public async Task<IEnumerable<CipherSettingDto>> List([FromQuery] string? ownerUserId, CancellationToken cancellationToken)
        {
            var settings = await _repository.ListAsync(cancellationToken);
            return settings.Select(CipherSettingMapper.ToDto);
        }

        /// <summary>
        /// Gets a stored setting.
        /// </summary>
        [HttpGet("{id}")]
        public async Task<ActionResult<CipherSettingDto>> Get(string id, CancellationToken cancellationToken)
        {
            var setting = await _repository.GetAsync(id, cancellationToken);
            return setting is null ? NotFound() : CipherSettingMapper.ToDto(setting);
        }

        /// <summary>
        /// Stores a new setting.
        /// </summary>
        [HttpPost]
        public async Task<ActionResult<CipherSettingDto>> Create(CipherSettingDto dto, CancellationToken cancellationToken)
        {
            if (!CipherSettingMapper.TryToDomain(dto, out var setting, out var errors))
            {
                return SettingValidationProblem(errors);
            }

            var created = await _repository.CreateAsync(setting!, cancellationToken);
            return CreatedAtAction(nameof(Get), new { id = created.Id }, CipherSettingMapper.ToDto(created));
        }

        /// <summary>
        /// Replaces a stored setting.
        /// </summary>
        [HttpPut("{id}")]
        public async Task<ActionResult<CipherSettingDto>> Update(string id, CipherSettingDto dto, CancellationToken cancellationToken)
        {
            if (dto.Id is not null && dto.Id != id)
            {
                return SettingValidationProblem(new[] { "The id in the body does not match the id in the route." });
            }
            if (!CipherSettingMapper.TryToDomain(dto, out var setting, out var errors))
            {
                return SettingValidationProblem(errors);
            }

            return await _repository.ReplaceAsync(id, setting!, cancellationToken)
                ? CipherSettingMapper.ToDto(setting!)
                : NotFound();
        }

        /// <summary>
        /// Deletes a stored setting.
        /// </summary>
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
        {
            return await _repository.DeleteAsync(id, cancellationToken) ? NoContent() : NotFound();
        }

        private ActionResult SettingValidationProblem(IEnumerable<string> errors)
        {
            var problem = new ValidationProblemDetails(new Dictionary<string, string[]> { ["setting"] = errors.ToArray() })
            {
                Status = StatusCodes.Status400BadRequest
            };
            return ValidationProblem(problem);
        }
    }
}
