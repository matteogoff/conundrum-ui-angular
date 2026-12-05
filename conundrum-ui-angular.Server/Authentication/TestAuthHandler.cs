using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace conundrum_ui_angular.Server.Authentication
{
    /// <summary>
    /// Authenticates requests from an <c>X-Test-User</c> header instead of an Entra ID token, so integration and
    /// API E2E tests can act as any user.
    /// </summary>
    /// <remarks>
    /// Registered only when the environment is <see cref="EnvironmentName"/>; never in Development or Production.
    /// </remarks>
    public class TestAuthHandler : AuthenticationHandler<AuthenticationSchemeOptions>
    {
        /// <summary>
        /// The authentication scheme name.
        /// </summary>
        public const string SchemeName = "Test";

        /// <summary>
        /// The only environment the scheme is registered in.
        /// </summary>
        public const string EnvironmentName = "Testing";

        /// <summary>
        /// The request header carrying the user id.
        /// </summary>
        public const string UserHeader = "X-Test-User";

        /// <summary>
        /// Initializes a new instance of the <see cref="TestAuthHandler"/> class.
        /// </summary>
        public TestAuthHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
            : base(options, logger, encoder)
        {
        }

        /// <inheritdoc />
        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var userId = Request.Headers[UserHeader].ToString();
            if (string.IsNullOrWhiteSpace(userId))
            {
                return Task.FromResult(AuthenticateResult.NoResult());
            }

            var identity = new ClaimsIdentity(new[] { new Claim("oid", userId), new Claim("name", userId) }, SchemeName);
            return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName)));
        }
    }
}
