using Conundrum.Model;
using Microsoft.Extensions.Options;
using MongoDB.Bson;
using MongoDB.Driver;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// MongoDB (and Azure Cosmos DB for MongoDB) implementation of <see cref="ICipherSettingsRepository"/>.
    /// </summary>
    public class MongoCipherSettingsRepository : ICipherSettingsRepository
    {
        private readonly IMongoCollection<CipherSetting> _collection;
        private readonly IMongoCollection<EnigmaMachineSetting> _enigma;

        /// <summary>
        /// Initializes a new instance of the <see cref="MongoCipherSettingsRepository"/> class.
        /// </summary>
        public MongoCipherSettingsRepository(IMongoDatabase database, IOptions<MongoOptions> options)
        {
            _collection = database.GetCollection<CipherSetting>(options.Value.CiphersCollection);
            _enigma = _collection.OfType<EnigmaMachineSetting>();
        }

        /// <inheritdoc />
        public async Task<IReadOnlyList<EnigmaMachineSetting>> ListAsync(CancellationToken cancellationToken = default)
        {
            return await _enigma.Find(FilterDefinition<EnigmaMachineSetting>.Empty)
                .SortBy(s => s.Name)
                .ToListAsync(cancellationToken);
        }

        /// <inheritdoc />
        public async Task<EnigmaMachineSetting?> GetAsync(string id, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return null;
            }
            return await _enigma.Find(s => s.Id == id).FirstOrDefaultAsync(cancellationToken);
        }

        /// <inheritdoc />
        public async Task<EnigmaMachineSetting> CreateAsync(EnigmaMachineSetting setting, CancellationToken cancellationToken = default)
        {
            setting.Id = null; // let the StringObjectIdGenerator assign one
            await _enigma.InsertOneAsync(setting, cancellationToken: cancellationToken);
            return setting;
        }

        /// <inheritdoc />
        public async Task<bool> ReplaceAsync(string id, EnigmaMachineSetting setting, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return false;
            }
            setting.Id = id;
            var result = await _enigma.ReplaceOneAsync(s => s.Id == id, setting, cancellationToken: cancellationToken);
            return result.MatchedCount == 1;
        }

        /// <inheritdoc />
        public async Task<bool> DeleteAsync(string id, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return false;
            }
            var result = await _enigma.DeleteOneAsync(s => s.Id == id, cancellationToken);
            return result.DeletedCount == 1;
        }

        /// <inheritdoc />
        public async Task EnsureIndexesAsync(CancellationToken cancellationToken = default)
        {
            // Cosmos DB for MongoDB only indexes _id by default, and sorting requires an index on the sort field.
            var byName = new CreateIndexModel<CipherSetting>(Builders<CipherSetting>.IndexKeys.Ascending(s => s.Name));
            await _collection.Indexes.CreateOneAsync(byName, cancellationToken: cancellationToken);
        }
    }
}
