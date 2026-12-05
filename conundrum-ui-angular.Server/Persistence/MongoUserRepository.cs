using Conundrum.Model;
using Microsoft.Extensions.Options;
using MongoDB.Driver;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// MongoDB (and Azure Cosmos DB for MongoDB) implementation of <see cref="IUserRepository"/>.
    /// </summary>
    public class MongoUserRepository : IUserRepository
    {
        private readonly IMongoCollection<User> _users;

        /// <summary>
        /// Initializes a new instance of the <see cref="MongoUserRepository"/> class.
        /// </summary>
        public MongoUserRepository(IMongoDatabase database, IOptions<MongoOptions> options)
        {
            _users = database.GetCollection<User>(options.Value.UsersCollection);
        }

        /// <inheritdoc />
        public async Task<bool> TryCreateAsync(User user, CancellationToken cancellationToken = default)
        {
            try
            {
                await _users.InsertOneAsync(user, cancellationToken: cancellationToken);
                return true;
            }
            catch (MongoWriteException ex) when (ex.WriteError.Category == ServerErrorCategory.DuplicateKey)
            {
                return false;
            }
        }
    }
}
