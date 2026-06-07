using Conundrum.Model;
using MongoDB.Driver;

namespace conundrum_ui_angular.Server.Adapters
{
    /// <summary>a
    /// Adapter for interacting with MongoDB to manage EnigmaMachineSetting.
    /// Implements the IConundrumDBAdapter interface.
    /// </summary>
    public class CipherSettingsDBAdapter : ConundrumMongoDBAdapter<ICipherSetting>

    {
        /// <summary>
        /// Initializes a new instance of the ConundrumMongoDBAdapter class.
        /// </summary>
        /// <param name="mongoClient">The MongoDB client instance.</param>
        /// <param name="databaseName">The name of the database.</param>
        /// <param name="collectionName">The name of the collection.</param>
        public CipherSettingsDBAdapter(IMongoClient mongoClient, string databaseName, string collectionName) 
            : base(mongoClient: mongoClient, databaseName : databaseName, collectionName : collectionName)
        {

        }
    }
}

