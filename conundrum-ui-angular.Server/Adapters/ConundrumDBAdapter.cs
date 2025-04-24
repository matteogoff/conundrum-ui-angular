using Conundrum.Model;
using Microsoft.Azure.Cosmos;

namespace conundrum_ui_angular.Server.Adapters
{
    /// <summary>
    /// Adapter for interacting with the Cosmos DB to manage EnigmaMachineSetting.
    /// Implements the IConundrumDBAdapter interface.
    /// </summary>
    public class ConundrumDBAdapter : IConundrumDBAdapter
    {
        private readonly CosmosClient _cosmosClient;
        private readonly Container _container;

        /// <summary>
        /// Initializes a new instance of the ConundrumDBAdapter class.
        /// </summary>
        /// <param name="cosmosClient">The Cosmos DB client instance.</param>
        /// <param name="databaseName">The name of the database.</param>
        /// <param name="containerName">The name of the container.</param>
        public ConundrumDBAdapter(CosmosClient cosmosClient, string databaseName, string containerName)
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
        public async Task<EnigmaMachineSetting> CreateCipherSettingsAsync(EnigmaMachineSetting settings)
        {
            if (settings == null) throw new ArgumentNullException(nameof(settings));

            // Add the EnigmaMachineSetting object to the Cosmos DB container
            ItemResponse<EnigmaMachineSetting> response = await _container.CreateItemAsync(settings, new PartitionKey(settings.Name));
            return response.Resource;
        }

        /// <inheritdoc />
        public async Task<EnigmaMachineSetting?> ReadCipherSettingsAsync(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("ID cannot be null or empty.", nameof(id));

            try
            {
                // Retrieve the EnigmaMachineSetting object by ID from the Cosmos DB container
                ItemResponse<EnigmaMachineSetting> response = await _container.ReadItemAsync<EnigmaMachineSetting>(id, new PartitionKey(id));
                return response.Resource;
            }
            catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                // Return null if the item is not found
                return null;
            }
        }

        /// <inheritdoc />
        public async Task<EnigmaMachineSetting> UpdateCipherSettingsAsync(EnigmaMachineSetting settings)
        {
            if (settings == null) throw new ArgumentNullException(nameof(settings));

            // Replace the existing EnigmaMachineSetting object in the Cosmos DB container
            ItemResponse<EnigmaMachineSetting> response = await _container.ReplaceItemAsync(settings, settings.Name, new PartitionKey(settings.Name));
            return response.Resource;
        }

        /// <inheritdoc />
        public async Task<bool> DeleteCipherSettingsAsync(string id)
        {
            if (string.IsNullOrWhiteSpace(id)) throw new ArgumentException("ID cannot be null or empty.", nameof(id));

            try
            {
                // Delete the EnigmaMachineSetting object by ID from the Cosmos DB container
                await _container.DeleteItemAsync<EnigmaMachineSetting>(id, new PartitionKey(id));
                return true;
            }
            catch (CosmosException ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                // Return false if the item is not found
                return false;
            }
        }
    }
}
