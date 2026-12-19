using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// CRUD for the signed-in user's stored cipher settings, of every supported type.
    /// </summary>
    /// <remarks>
    /// Every action is scoped to the current user: another user's setting answers 404, as if it did not exist.
    /// </remarks>
    [ApiController]
    [Route("api/[controller]")]
    public class CipherSettingsController : ControllerBase
    {
        private readonly ICipherSettingsRepository _repository;
        private readonly CipherSettingMapper _mapper;
        private readonly ICurrentUser _currentUser;
        private readonly CipherSettingsOptions _options;

        public CipherSettingsController(ICipherSettingsRepository repository, CipherSettingMapper mapper, ICurrentUser currentUser, IOptions<CipherSettingsOptions> options)
        {
            _repository = repository;
            _mapper = mapper;
            _currentUser = currentUser;
            _options = options.Value;
        }

        /// <summary>
        /// Lists the user's settings, ordered by name.
        /// </summary>
        [HttpGet]
        public async Task<IEnumerable<CipherSettingDto>> List(CancellationToken cancellationToken)
        {
            var settings = await _repository.ListAsync(_currentUser.Id, cancellationToken);
            return settings.Select(_mapper.ToDto);
        }

        /// <summary>
        /// Gets one of the user's settings.
        /// </summary>
        [HttpGet("{id}")]
        public async Task<ActionResult<CipherSettingDto>> Get(string id, CancellationToken cancellationToken)
        {
            var setting = await _repository.GetAsync(_currentUser.Id, id, cancellationToken);
            return setting is null ? NotFound() : _mapper.ToDto(setting);
        }

        /// <summary>
        /// Stores a new setting for the user, unless they already have <see cref="CipherSettingsOptions.MaxPerUser"/>.
        /// </summary>
        [HttpPost]
        public async Task<ActionResult<CipherSettingDto>> Create(CipherSettingDto dto, CancellationToken cancellationToken)
        {
            if (!_mapper.TryToDomain(dto, out var setting, out var errors))
            {
                return SettingValidationProblem(errors);
            }

            // Count-then-insert isn't atomic: simultaneous creates can overshoot the cap by a few, which is acceptable.
            if (await _repository.CountAsync(_currentUser.Id, cancellationToken) >= _options.MaxPerUser)
            {
                return Conflict(new ProblemDetails
                {
                    Title = "Setting limit reached",
                    Detail = $"You can store at most {_options.MaxPerUser} cipher settings. Delete one to add another.",
                    Status = StatusCodes.Status409Conflict,
                });
            }

            setting.OwnerUserId = _currentUser.Id;
            setting.Revision = 1;
            var created = await _repository.CreateAsync(setting, cancellationToken);
            return CreatedAtAction(nameof(Get), new { id = created.Id }, _mapper.ToDto(created));
        }

        /// <summary>
        /// Replaces one of the user's settings and bumps its revision. When the body carries a
        /// <see cref="CipherSettingDto.Revision"/> that is no longer the stored one, nothing is saved and the answer
        /// is 409; without a revision the save always wins. A setting keeps its cipher type: changing it answers 400,
        /// because messages started with the setting hold state that only fits that type.
        /// </summary>
        [HttpPut("{id}")]
        public async Task<ActionResult<CipherSettingDto>> Update(string id, CipherSettingDto dto, CancellationToken cancellationToken)
        {
            if (dto.Id is not null && dto.Id != id)
            {
                return SettingValidationProblem(new[] { "The id in the body does not match the id in the route." });
            }
            if (!_mapper.TryToDomain(dto, out var setting, out var errors))
            {
                return SettingValidationProblem(errors);
            }

            // A stored setting's type never changes, so reading it before the replace leaves no race.
            var stored = await _repository.GetAsync(_currentUser.Id, id, cancellationToken);
            if (stored is null)
            {
                return NotFound();
            }
            if (stored.GetType() != setting.GetType())
            {
                return SettingValidationProblem(new[] { $"This is a setting of type '{stored.Type}', which can't be changed to '{setting.Type}'. Create a new setting instead." });
            }

            return await _repository.ReplaceAsync(_currentUser.Id, id, setting, dto.Revision, cancellationToken) switch
            {
                ReplaceResult.Replaced => _mapper.ToDto(setting),
                ReplaceResult.Conflict => Conflict(new ProblemDetails
                {
                    Title = "Setting changed",
                    Detail = "This setting was saved somewhere else after you loaded it. Reload it, then make your change again.",
                    Status = StatusCodes.Status409Conflict,
                }),
                _ => NotFound(),
            };
        }

        /// <summary>
        /// Deletes one of the user's settings.
        /// </summary>
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id, CancellationToken cancellationToken)
        {
            return await _repository.DeleteAsync(_currentUser.Id, id, cancellationToken) ? NoContent() : NotFound();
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
