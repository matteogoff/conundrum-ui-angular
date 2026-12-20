using System.Collections.Concurrent;
using Conundrum.Model;
using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.Extensions.Logging;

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
    /// A logger that keeps what it is given, for tests of what a class reports.
    /// </summary>
    internal sealed class RecordingLogger<T> : ILogger<T>
    {
        public List<(LogLevel Level, Exception? Exception, string Message)> Entries { get; } = new();

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
            => Entries.Add((logLevel, exception, formatter(state, exception)));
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
