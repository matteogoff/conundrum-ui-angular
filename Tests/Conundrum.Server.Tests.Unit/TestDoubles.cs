using System.Collections.Concurrent;
using Conundrum.Model;
using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Persistence;

namespace Conundrum.Server.Tests.Unit
{
    /// <summary>
    /// A fixed signed-in user.
    /// </summary>
    internal sealed record FakeCurrentUser(string Id, string? DisplayName = null, string? Email = null) : ICurrentUser;

    /// <summary>
    /// A clock stopped at a fixed instant.
    /// </summary>
    internal sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    /// <summary>
    /// A dictionary-backed <see cref="IUserRepository"/>; like the database, ids are unique.
    /// </summary>
    internal sealed class InMemoryUserRepository : IUserRepository
    {
        private readonly ConcurrentDictionary<string, User> _users = new();

        public IReadOnlyCollection<User> All => _users.Values.ToList();

        public Task<bool> TryCreateAsync(User user, CancellationToken cancellationToken = default)
            => Task.FromResult(_users.TryAdd(user.Id!, user));
    }
}
