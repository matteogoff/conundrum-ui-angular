using conundrum_ui_angular.Server.Ciphers;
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
        private static readonly FilterDefinitionBuilder<CipherSetting> Filter = Builders<CipherSetting>.Filter;

        private readonly IMongoCollection<CipherSetting> _collection;
        private readonly FilterDefinition<CipherSetting> _supported;

        /// <summary>
        /// Initializes a new instance of the <see cref="MongoCipherSettingsRepository"/> class.
        /// </summary>
        public MongoCipherSettingsRepository(IMongoDatabase database, IOptions<MongoOptions> options, CipherTypeRegistry types)
        {
            _collection = database.GetCollection<CipherSetting>(options.Value.CiphersCollection);
            // Other types' documents stay hidden: the mapper, and for unmapped classes the driver, can't read them, so one
            // of them would fail the whole list.
            _supported = Filter.In("_t", types.Types.Select(t => t.Type));
        }

        /// <inheritdoc />
        public async Task<IReadOnlyList<CipherSetting>> ListAsync(string ownerUserId, CancellationToken cancellationToken = default)
        {
            return await _collection.Find(OwnedBy(ownerUserId))
                .SortBy(s => s.Name)
                .ToListAsync(cancellationToken);
        }

        /// <inheritdoc />
        public async Task<CipherSetting?> GetAsync(string ownerUserId, string id, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return null;
            }
            return await _collection.Find(Owned(ownerUserId, id)).FirstOrDefaultAsync(cancellationToken);
        }

        /// <inheritdoc />
        public Task<long> CountAsync(string ownerUserId, CancellationToken cancellationToken = default)
        {
            return _collection.CountDocumentsAsync(OwnedBy(ownerUserId), cancellationToken: cancellationToken);
        }

        /// <inheritdoc />
        public async Task<CipherSetting> CreateAsync(CipherSetting setting, CancellationToken cancellationToken = default)
        {
            setting.Id = null; // let the StringObjectIdGenerator assign one
            await _collection.InsertOneAsync(setting, cancellationToken: cancellationToken);
            return setting;
        }

        /// <inheritdoc />
        public async Task CreateManyAsync(IReadOnlyCollection<CipherSetting> settings, CancellationToken cancellationToken = default)
        {
            if (settings.Count == 0)
            {
                return;
            }
            foreach (var setting in settings)
            {
                setting.Id = null;
            }
            await _collection.InsertManyAsync(settings, cancellationToken: cancellationToken);
        }

        /// <inheritdoc />
        public async Task<ReplaceResult> ReplaceAsync(string ownerUserId, string id, CipherSetting setting, int? expectedRevision, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return ReplaceResult.NotFound;
            }

            int expected;
            if (expectedRevision is int given)
            {
                expected = given;
            }
            else
            {
                var current = await GetAsync(ownerUserId, id, cancellationToken);
                if (current is null)
                {
                    return ReplaceResult.NotFound;
                }
                expected = current.Revision;
            }

            setting.Id = id;
            setting.OwnerUserId = ownerUserId;
            setting.Revision = expected + 1;
            var owned = Owned(ownerUserId, id);
            var result = await _collection.ReplaceOneAsync(owned & RevisionIs(expected), setting, cancellationToken: cancellationToken);
            if (result.MatchedCount == 1)
            {
                return ReplaceResult.Replaced;
            }
            return await _collection.Find(owned).AnyAsync(cancellationToken) ? ReplaceResult.Conflict : ReplaceResult.NotFound;
        }

        /// <inheritdoc />
        public async Task<bool> DeleteAsync(string ownerUserId, string id, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return false;
            }
            var result = await _collection.DeleteOneAsync(Owned(ownerUserId, id), cancellationToken);
            return result.DeletedCount == 1;
        }

        /// <inheritdoc />
        public async Task<bool> TouchAsync(string ownerUserId, string id, DateOnly date, CancellationToken cancellationToken = default)
        {
            if (!ObjectId.TryParse(id, out _))
            {
                return false;
            }
            var filter = Owned(ownerUserId, id) & Filter.Lt(s => s.Date, date);
            var result = await _collection.UpdateOneAsync(filter, Builders<CipherSetting>.Update.Set(s => s.Date, date), cancellationToken: cancellationToken);
            return result.ModifiedCount == 1;
        }

        /// <inheritdoc />
        public async Task<IReadOnlyList<CipherSetting>> ListTemplatesAsync(CancellationToken cancellationToken = default)
        {
            // Matches documents whose ownerUserId is null or missing (settings stored before ownership existed).
            return await _collection.Find(OwnedBy(null)).ToListAsync(cancellationToken);
        }

        /// <inheritdoc />
        public async Task<long> DeleteTemplatesAsync(CancellationToken cancellationToken = default)
        {
            var result = await _collection.DeleteManyAsync(OwnedBy(null), cancellationToken);
            return result.DeletedCount;
        }

        /// <inheritdoc />
        public async Task EnsureIndexesAsync(CancellationToken cancellationToken = default)
        {
            // Cosmos DB for MongoDB only indexes _id by default, and sorting requires an index on the sort field.
            // Names are not unique per owner, so this is a plain (non-unique) compound index.
            var byOwnerAndName = new CreateIndexModel<CipherSetting>(Builders<CipherSetting>.IndexKeys
                .Ascending(s => s.OwnerUserId)
                .Ascending(s => s.Name));
            await _collection.Indexes.CreateOneAsync(byOwnerAndName, cancellationToken: cancellationToken);
        }

        private FilterDefinition<CipherSetting> OwnedBy(string? ownerUserId)
            => _supported & Filter.Eq(s => s.OwnerUserId, ownerUserId);

        private FilterDefinition<CipherSetting> Owned(string ownerUserId, string id)
            => OwnedBy(ownerUserId) & Filter.Eq(s => s.Id, id);

        // Documents written before revisions existed have no revision element; they count as revision 1.
        private static FilterDefinition<CipherSetting> RevisionIs(int revision)
        {
            var filter = Filter.Eq(s => s.Revision, revision);
            return revision == 1 ? filter | Filter.Exists(s => s.Revision, false) : filter;
        }
    }
}
