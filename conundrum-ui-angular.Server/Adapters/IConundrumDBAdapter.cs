using Conundrum.Model;

namespace conundrum_ui_angular.Server.Adapters
{
    /// <summary>
    /// Interface for database operations related to EnigmaMachineSetting.
    /// Provides methods for creating, reading, updating, and deleting EnigmaMachineSetting.
    /// </summary>
    public interface IConundrumDBAdapter
    {
        /// <summary>
        /// Creates a new EnigmaMachineSetting entry in the database.
        /// </summary>
        /// <param name="settings">The EnigmaMachineSetting object to create.</param>
        /// <returns>The created EnigmaMachineSetting object.</returns>
        Task<EnigmaMachineSetting> CreateCipherSettingsAsync(EnigmaMachineSetting settings);

        /// <summary>
        /// Reads a EnigmaMachineSetting entry from the database by its ID.
        /// </summary>
        /// <param name="id">The unique identifier of the EnigmaMachineSetting to read.</param>
        /// <returns>The EnigmaMachineSetting object if found, otherwise null.</returns>
        Task<EnigmaMachineSetting?> ReadCipherSettingsAsync(string id);

        /// <summary>
        /// Updates an existing EnigmaMachineSetting entry in the database.
        /// </summary>
        /// <param name="settings">The EnigmaMachineSetting object with updated values.</param>
        /// <returns>The updated EnigmaMachineSetting object.</returns>
        Task<EnigmaMachineSetting> UpdateCipherSettingsAsync(EnigmaMachineSetting settings);

        /// <summary>
        /// Deletes a EnigmaMachineSetting entry from the database by its ID.
        /// </summary>
        /// <param name="id">The unique identifier of the EnigmaMachineSetting to delete.</param>
        /// <returns>True if the deletion was successful, otherwise false.</returns>
        Task<bool> DeleteCipherSettingsAsync(string id);

        /// <summary>
        /// Initializes the database and container if they do not exist.
        /// </summary>
        Task InitializeAsync();
    }
}
