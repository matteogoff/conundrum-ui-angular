using Conundrum.Crypto;
using conundrum_ui_angular.Server.Adapters;

using conundrum_ui_angular.Server.Factories;
using Microsoft.Azure.Cosmos;

namespace conundrum_ui_angular.Server.Factories
{
    public class ConundrumDbFactory
    {
        private static readonly IConfiguration _configuration;

        static ConundrumDbFactory()
        {
            // Assuming a configuration provider is set up in the application
            _configuration = new ConfigurationBuilder()
                .AddJsonFile("appsettings.json", optional: true, reloadOnChange: true)
                .AddUserSecrets<ConundrumDbFactory>() // Add support for secrets.json
                .AddEnvironmentVariables()
                .Build();
        }

        public static IConundrumDBAdapter Create()
        {
            // Retrieve the connection string from configuration
            string connectionString = _configuration["ConnectionStrings:ConundrumDBConnection"];
            if (string.IsNullOrEmpty(connectionString))
            {
                throw new InvalidOperationException("Connection string 'ConnectionStrings:ConundrumDBConnection' is not configured.");
            }

            // Initialize the CosmosClient with the connection string
            CosmosClient client = new CosmosClient(connectionString);

            // Pass the CosmosClient to the adapter for database operations
            IConundrumDBAdapter result = new ConundrumDBAdapter(client,"CipherSettings", "Defaults");

            return result;
        }
    }
}
