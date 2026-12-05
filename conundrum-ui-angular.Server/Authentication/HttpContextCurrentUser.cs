using System.Security.Claims;
using Microsoft.Identity.Web;

namespace conundrum_ui_angular.Server.Authentication
{
    /// <summary>
    /// Reads the <see cref="ICurrentUser"/> from the request's authenticated <see cref="ClaimsPrincipal"/>.
    /// </summary>
    public class HttpContextCurrentUser : ICurrentUser
    {
        private readonly IHttpContextAccessor _accessor;

        /// <summary>
        /// Initializes a new instance of the <see cref="HttpContextCurrentUser"/> class.
        /// </summary>
        public HttpContextCurrentUser(IHttpContextAccessor accessor)
        {
            _accessor = accessor;
        }

        private ClaimsPrincipal? Principal => _accessor.HttpContext?.User;

        /// <inheritdoc />
        public string Id => Principal?.GetObjectId()
            ?? throw new InvalidOperationException("The request has no signed-in user with an object id (oid) claim.");

        /// <inheritdoc />
        public string? DisplayName => Principal?.FindFirst("name")?.Value;

        /// <inheritdoc />
        public string? Email => (Principal?.FindFirst("preferred_username") ?? Principal?.FindFirst(ClaimTypes.Email))?.Value;
    }
}
