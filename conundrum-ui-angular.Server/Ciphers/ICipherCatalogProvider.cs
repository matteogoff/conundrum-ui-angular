namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Supplies one cipher type's reference data. Registered as a keyed singleton per type.
    /// </summary>
    public interface ICipherCatalogProvider
    {
        /// <summary>
        /// Gets the catalog. It is fixed for the life of the process, and each type has its own shape.
        /// </summary>
        object GetCatalog();
    }
}
