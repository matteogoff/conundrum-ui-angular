using Conundrum.Model;
using MongoDB.Driver;
using MongoDB.Bson;

namespace conundrum_ui_angular.Server.Adapters
{
    /// <summary>a
    /// Adapter for interacting with MongoDB to manage EnigmaMachineSetting.
    /// Implements the IConundrumDBAdapter interface.
    /// </summary>
    public class ConundrumMongoDBAdapter<T> : IConundrumDBAdapter<T> where T : IContainerCollection
    {
        private readonly IMongoClient _mongoClient;
        private readonly IMongoDatabase _database;
        private readonly IMongoCollection<T> _collection;

        public ConundrumMongoDBAdapter(IMongoClient mongoClient, string databaseName, string collectionName)
        {
            _mongoClient = mongoClient ?? throw new ArgumentNullException(nameof(mongoClient));
            _database = _mongoClient.GetDatabase(databaseName);
            _collection = _database.GetCollection<T>(collectionName);
        }

        public Task InitializeAsync()
        {
            return Task.CompletedTask;
        }

        public async Task<T> CreateAsync(T item)
        {
            if (item == null) throw new ArgumentNullException(nameof(item));
            await _collection.InsertOneAsync(item);
            return item;
        }

        public async Task<T?> ReadAsync(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("ID cannot be null or empty.", nameof(id));
            var filter = Builders<T>.Filter.Eq("_id", id);
            return await _collection.Find(filter).FirstOrDefaultAsync();
        }

        public async Task<T> UpdateAsync(T item)
        {
            if (item == null) throw new ArgumentNullException(nameof(item));
            var filter = Builders<T>.Filter.Eq("_id", item.CollectionName);
            await _collection.ReplaceOneAsync(filter, item, new ReplaceOptions { IsUpsert = true });
            return item;
        }

        public async Task<bool> DeleteAsync(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("ID cannot be null or empty.", nameof(id));
            var filter = Builders<T>.Filter.Eq("_id", id);
            var result = await _collection.DeleteOneAsync(filter);
            return result.DeletedCount > 0;
        }

        /// <summary>
        /// Searches the MongoDB collection for documents where the "Name" property matches the given query string (case-insensitive).
        /// </summary>
        /// <param name="query">The search string to match against the "Name" property.</param>
        /// <returns>A list of matching documents of type T.</returns>
        public async Task<List<T>> Search(string query)
        {
            // Build a case-insensitive regular expression filter for the "Name" property.
            var filter = Builders<T>.Filter.Regex("Name", new MongoDB.Bson.BsonRegularExpression(query, "i"));

            // Execute the query and retrieve the matching documents as a list.
            var results = await _collection.Find(filter).ToListAsync();

            // Return the list of matching documents.
            return results;
        }
    }
}

