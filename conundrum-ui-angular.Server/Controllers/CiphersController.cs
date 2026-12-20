using System.Text.Json;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// Version 2 of the cipher API: the supported cipher types, and each type's reference data and key presses. The
    /// route's <c>{type}</c> picks the handlers, so this controller knows nothing about any one cipher.
    /// </summary>
    [ApiController]
    [Route("api/v2/ciphers")]
    public class CiphersController : ControllerBase
    {
        private readonly CipherTypeRegistry _types;
        private readonly IServiceProvider _services;
        private readonly JsonSerializerOptions _json;

        public CiphersController(CipherTypeRegistry types, IServiceProvider services, IOptions<JsonOptions> json)
        {
            _types = types;
            _services = services;
            _json = json.Value.JsonSerializerOptions;
        }

        /// <summary>
        /// Lists the cipher types this server supports.
        /// </summary>
        [HttpGet]
        public IEnumerable<CipherTypeDto> List()
            => _types.Types.Select(t => new CipherTypeDto(t.Type, t.DisplayName, t.Remote, t.Reciprocal));

        /// <summary>
        /// Gets a type's reference data, in the type's own shape. For Enigma: every model with its rotors, Greek wheels
        /// and reflectors, plus the Enigma-Uhr and UKW-D tables. For Caesar: ready-made ciphers and the affine
        /// alphabets. The data only changes with a new server version, so clients may cache it.
        /// </summary>
        /// <param name="type">The cipher type, in any case.</param>
        /// <response code="404">The cipher type isn't supported.</response>
        [HttpGet("{type}/catalog")]
        [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        public ActionResult GetCatalog(string type)
        {
            if (!_types.TryFind(type, out var cipher))
            {
                return UnknownType();
            }

            // Set here rather than with [ResponseCache], which would also let clients cache the 404 for a type that a
            // later version adds.
            Response.Headers.CacheControl = "private, max-age=3600";
            return Ok(_services.GetRequiredKeyedService<ICipherCatalogProvider>(cipher.Type).GetCatalog());
        }

        /// <summary>
        /// Presses keys on a machine of the given type. The server keeps nothing between calls: the request carries the
        /// setting (inline or stored) and the machine's state, and the response says where the machine ends up.
        /// </summary>
        /// <remarks>
        /// The body and the response are the type's own. Every type takes <c>input</c>, and either <c>setting</c> or
        /// <c>cipherSettingId</c> with an optional <c>revision</c>; Enigma adds <c>positions</c> and
        /// <c>reflectorPosition</c>; Caesar adds <c>position</c> and the required <c>direction</c>, <c>encrypt</c> or
        /// <c>decrypt</c>. Typing on a stored setting records today as its last-used date, but doesn't change
        /// its revision.
        /// </remarks>
        /// <param name="type">The cipher type, in any case.</param>
        /// <param name="body">The type's request.</param>
        /// <param name="cancellationToken">Cancels the operation.</param>
        /// <response code="400">The setting, state or input are invalid.</response>
        /// <response code="404">The cipher type isn't supported, or the stored setting doesn't exist or belongs to someone else.</response>
        /// <response code="409">The stored setting has been saved since the request's revision.</response>
        [HttpPost("{type}/keys")]
        [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
        [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
        [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
        public async Task<ActionResult> Keys(string type, [FromBody] JsonElement body, CancellationToken cancellationToken)
        {
            if (!_types.TryFind(type, out var cipher))
            {
                return UnknownType();
            }
            var handler = _services.GetRequiredKeyedService<ICipherKeysHandler>(cipher.Type);

            // The body's shape depends on the route, so it is read and validated here the way MVC would.
            object? request;
            try
            {
                request = body.Deserialize(handler.RequestType, _json);
            }
            catch (JsonException ex)
            {
                return Invalid(ex.Path ?? "$", ex.Message);
            }
            if (request is null)
            {
                return Invalid("$", "A request body is required.");
            }
            if (!TryValidateModel(request))
            {
                return ValidationProblem(ModelState);
            }

            return await handler.PressAsync(request, cancellationToken) switch
            {
                CipherKeysResult.Pressed pressed => Ok(pressed.Response),
                CipherKeysResult.Invalid invalid => Invalid(invalid.Field, invalid.Errors),
                CipherKeysResult.StaleRevision stale => Stale(stale.CurrentRevision),
                CipherKeysResult.SettingNotFound => NotFound(),
                var other => throw new InvalidOperationException($"Unexpected result {other.GetType().Name}."),
            };
        }

        private ActionResult UnknownType()
        {
            return NotFound(new ProblemDetails
            {
                Title = "Unknown cipher type",
                Detail = $"This server supports: {string.Join(", ", _types.Types.Select(t => t.Type))}.",
                Status = StatusCodes.Status404NotFound,
            });
        }

        private ActionResult Stale(int currentRevision)
        {
            var conflict = new ProblemDetails
            {
                Title = "Setting changed",
                Detail = $"This setting is now at revision {currentRevision}. Load it again to type on the saved version.",
                Status = StatusCodes.Status409Conflict,
            };
            conflict.Extensions["revision"] = currentRevision;
            return Conflict(conflict);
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
