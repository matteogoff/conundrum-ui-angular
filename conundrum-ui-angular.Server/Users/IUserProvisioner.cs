using conundrum_ui_angular.Server.Authentication;

namespace conundrum_ui_angular.Server.Users
{
    /// <summary>
    /// Sets up a user's account the first time they use the API.
    /// </summary>
    public interface IUserProvisioner
    {
        /// <summary>
        /// Stores <paramref name="user"/> and copies the preset templates into their account, once per user.
        /// Later calls for the same user do nothing.
        /// </summary>
        Task EnsureProvisionedAsync(ICurrentUser user, CancellationToken cancellationToken = default);
    }
}
