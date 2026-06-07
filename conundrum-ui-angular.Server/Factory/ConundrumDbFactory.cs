using Conundrum.Crypto;
using Conundrum.Model;
using conundrum_ui_angular.Server.Adapters;
using conundrum_ui_angular.Server.Factories;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Serializers;
using MongoDB.Driver;
using System.Collections;

namespace conundrum_ui_angular.Server.Factories
{
    public class ConundrumDbFactory
    {
        private static readonly IConfiguration _configuration;

        static ConundrumDbFactory()
        {
            BsonSerializer.RegisterSerializer(new GuidSerializer(GuidRepresentation.Standard));

            // Assuming a configuration provider is set up in the application
            _configuration = new ConfigurationBuilder()
                .AddJsonFile("appsettings.json", optional: true, reloadOnChange: true)
                .AddUserSecrets<ConundrumDbFactory>() // Add support for secrets.json
                .AddEnvironmentVariables()
                .Build();
        }

        // Fix for CS0080 and CS0246: Make the class generic to allow constraints on T
        public static IConundrumDBAdapter<T> Create<T>() where T : IContainerCollection, new()
        {
            // Retrieve the MongoDB connection string from configuration
            string connectionString = _configuration["ConnectionStrings:ConundrumDBConnection"];
            if (string.IsNullOrEmpty(connectionString))
            {
                throw new InvalidOperationException("Connection string 'ConnectionStrings:ConundrumDBConnection' is not configured.");
            }

            // Retrieve the database and collection names from configuration
            string databaseName = _configuration["ConnectionStrings:ConundrumDBName"];
            if (string.IsNullOrEmpty(databaseName))
            {
                throw new InvalidOperationException("Database name 'ConnectionStrings:ConundrumDBName' is not configured.");
            }

            // Create an instance of T to access the CollectionName property
            T instance = new T();
            string collectionName = instance.CollectionName;
            if (string.IsNullOrEmpty(collectionName))
            {
                throw new InvalidOperationException("Collection name 'ConnectionStrings:ConundrumDBContainer' is not configured.");
            }
            var settings = MongoClientSettings.FromConnectionString(connectionString);

            // Initialize the MongoClient with the connection string
            var mongoClient = new MongoClient(settings);

            // Pass the MongoClient, database name, and collection name to the adapter
            IConundrumDBAdapter<T> result = new ConundrumMongoDBAdapter<T>(mongoClient, databaseName, collectionName);

            return result;
        }

        public static string GetCollectionName<T>()
        {
            // Use reflection to get the static property
            var prop = typeof(T).GetProperty("CollectionName", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.Public);
            return prop?.GetValue(null)?.ToString();
        }


    }
}