namespace conundrum_ui_angular.Server.Adapters
{
    /// <summary>
    /// Generic interface for database operations.
    /// Provides methods for creating, reading, updating, and deleting objects of type T.
    /// </summary>
    /// <typeparam name="T">The type of object to operate on.</typeparam>
    public interface IConundrumDBAdapter<T>
    {
        /// <summary>
        /// Creates a new entry in the database.
        /// </summary>
        /// <param name="item">The object to create.</param>
        /// <returns>The created object.</returns>
        Task<T> CreateAsync(T item);

        /// <summary>
        /// Reads an entry from the database by its ID.
        /// </summary>
        /// <param name="id">The unique identifier of the object to read.</param>
        /// <returns>The object if found, otherwise null.</returns>
        Task<T?> ReadAsync(string id);

        /// <summary>
        /// Updates an existing entry in the database.
        /// </summary>
        /// <param name="item">The object with updated values.</param>
        /// <returns>The updated object.</returns>
        Task<T> UpdateAsync(T item);

        /// <summary>
        /// Deletes an entry from the database by its ID.
        /// </summary>
        /// <param name="id">The unique identifier of the object to delete.</param>
        /// <returns>True if the deletion was successful, otherwise false.</returns>
        Task<bool> DeleteAsync(string id);

        /// <summary>
        /// Initializes the database and container if they do not exist.
        /// </summary>
        Task InitializeAsync();
    }
}
