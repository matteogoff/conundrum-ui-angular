using Conundrum.Model;
using Microsoft.Azure.Cosmos;

namespace conundrum_ui_angular.Server.Adapters
{
    /// <summary>
    /// Adapter for interacting with the Cosmos DB to manage EnigmaMachineSetting.
    /// Implements the IConundrumDBAdapter interface.
    /// </summary>
    public class ConundrumCosmosDBAdapter<T> : IConundrumDBAdapter<T> where T : IContainerCollection
    {
        private readonly CosmosClient _cosmosClient;
        private readonly Container _container;

        /// <summary>
        /// Initializes a new instance of the ConundrumDBAdapter class.
        /// </summary>
        /// <param name="cosmosClient">The Cosmos DB client instance.</param>
        /// <param name="databaseName">The name of the database.</param>
        /// <param name="containerName">The name of the container.</param>
        public ConundrumCosmosDBAdapter(CosmosClient cosmosClient, string databaseName, string containerName)
        {
            _cosmosClient = cosmosClient ?? throw new ArgumentNullException(nameof(cosmosClient));
            _container = _cosmosClient.GetContainer(databaseName, containerName);
        }

        /// <summary>
        /// Initializes the database and container if they do not exist.
        /// </summary>
        public async Task InitializeAsync()
        {
            // Ensure the database and container are created if they do not exist
            await _cosmosClient.CreateDatabaseIfNotExistsAsync("ConundrumDB");
            await _cosmosClient.GetDatabase("ConundrumDB").CreateContainerIfNotExistsAsync("CipherSettings", "/id");
        }

        /// <inheritdoc />
        public async Task<T> CreateAsync(T item)
        {
            if (item == null) throw new ArgumentNullException(nameof(item));

            // Ensure the item has a property or method to retrieve the partition key value
            if (item is IPartitionKeyProvider partitionKeyProvider)
            {
                // Add the item to the Cosmos DB container using the partition key provided by the interface
                ItemResponse<T> response = await _container.CreateItemAsync(item, new PartitionKey(partitionKeyProvider.GetPartitionKey()));
                return response.Resource;
            }
            else
            {
                throw new InvalidOperationException($"The type {typeof(T).Name} must implement IPartitionKeyProvider to provide a partition key.");
            }
        }

        /// <inheritdoc />
        public async Task<T> ReadAsync(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("ID cannot be null or empty.", nameof(id));

            try
            {
                // Retrieve the EnigmaMachineSetting object by ID from the Cosmos DB container
                ItemResponse<T> response = await _container.ReadItemAsync<T>(id, new PartitionKey(id));
                return response.Resource;
            }
            catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                // Return default(T) if the item is not found
                return default;
            }
        }

        /// <inheritdoc />
        public async Task<T> UpdateAsync(T item)
        {
            if (item == null) throw new ArgumentNullException(nameof(item));

            // Ensure the item has a property or method to retrieve the partition key value
            if (item is IPartitionKeyProvider partitionKeyProvider)
            {
                // Replace the existing item in the Cosmos DB container using the partition key provided by the interface
                ItemResponse<T> response = await _container.ReplaceItemAsync(item, partitionKeyProvider.GetPartitionKey(), new PartitionKey(partitionKeyProvider.GetPartitionKey()));
                return response.Resource;
            }
            else
            {
                throw new InvalidOperationException($"The type {typeof(T).Name} must implement IPartitionKeyProvider to provide a partition key.");
            }
        }

        /// <inheritdoc />
        public async Task<bool> DeleteAsync(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("ID cannot be null or empty.", nameof(id));

            try
            {
                // Delete the EnigmaMachineSetting object by ID from the Cosmos DB container
                await _container.DeleteItemAsync<T>(id, new PartitionKey(id));
                return true;
            }
            catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                // Return false if the item is not found
                return false;
            }
        }
    }
    /// <summary>
    /// Interface to provide partition key for Cosmos DB items.
    /// </summary>
    public interface IPartitionKeyProvider
    {
        /// <summary>
        /// Gets the partition key for the item.
        /// </summary>
        /// <returns>The partition key as a string.</returns>
        string GetPartitionKey();
    }
}
