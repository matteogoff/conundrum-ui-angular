using Conundrum.Model;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Stores the users who have signed in.
    /// </summary>
    public interface IUserRepository
    {
        /// <summary>
        /// Inserts <paramref name="user"/> unless a user with the same <see cref="User.Id"/> already exists.
        /// </summary>
        /// <returns><see langword="true"/> if this call inserted the user; <see langword="false"/> if they already existed.</returns>
        Task<bool> TryCreateAsync(User user, CancellationToken cancellationToken = default);
    }
}
