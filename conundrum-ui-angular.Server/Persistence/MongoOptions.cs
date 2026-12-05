using System.ComponentModel.DataAnnotations;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Settings for the MongoDB-compatible document store (local MongoDB or Azure Cosmos DB for MongoDB).
    /// </summary>
    /// <remarks>
    /// Bound from the <c>Mongo</c> configuration section. <see cref="ConnectionString"/> falls back to
    /// <c>ConnectionStrings:ConundrumDBConnection</c> (Key Vault secret <c>ConnectionStrings--ConundrumDBConnection</c>),
    /// and <see cref="DatabaseName"/> falls back to <c>ConnectionStrings:ConundrumDBName</c>, then <c>conundrum</c>.
    /// </remarks>
    public class MongoOptions
    {
        /// <summary>
        /// The configuration section name.
        /// </summary>
        public const string SectionName = "Mongo";

        /// <summary>
        /// The MongoDB connection string. For Cosmos DB for MongoDB it must include <c>retryWrites=false</c>.
        /// </summary>
        [Required(ErrorMessage = "A MongoDB connection string is required: set ConnectionStrings:ConundrumDBConnection (user secrets, env var, or Key Vault).")]
        public string? ConnectionString { get; set; }

        /// <summary>
        /// The database name.
        /// </summary>
        [Required]
        public string? DatabaseName { get; set; }

        /// <summary>
        /// The collection that stores cipher settings.
        /// </summary>
        [Required]
        public string CiphersCollection { get; set; } = "Ciphers";

        /// <summary>
        /// The collection that stores users.
        /// </summary>
        [Required]
        public string UsersCollection { get; set; } = "Users";

        /// <summary>
        /// When <see langword="true"/>, the preset Enigma settings are inserted at startup if the collection is empty.
        /// </summary>
        public bool SeedPresets { get; set; }
    }
}
