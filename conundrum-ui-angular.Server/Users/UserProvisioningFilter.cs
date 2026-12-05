using conundrum_ui_angular.Server.Authentication;
using Microsoft.AspNetCore.Mvc.Filters;

namespace conundrum_ui_angular.Server.Users
{
    /// <summary>
    /// Provisions the signed-in user before any API action runs, so their first request already sees their
    /// copies of the presets.
    /// </summary>
    public class UserProvisioningFilter : IAsyncActionFilter
    {
        private readonly IUserProvisioner _provisioner;
        private readonly ICurrentUser _currentUser;

        /// <summary>
        /// Initializes a new instance of the <see cref="UserProvisioningFilter"/> class.
        /// </summary>
        public UserProvisioningFilter(IUserProvisioner provisioner, ICurrentUser currentUser)
        {
            _provisioner = provisioner;
            _currentUser = currentUser;
        }

        /// <inheritdoc />
        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            if (context.HttpContext.User.Identity?.IsAuthenticated == true)
            {
                await _provisioner.EnsureProvisionedAsync(_currentUser, context.HttpContext.RequestAborted);
            }
            await next();
        }
    }
}
