namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Describes one cipher type the API supports. Registered by <c>AddCipher</c> and collected in the
    /// <see cref="CipherTypeRegistry"/>.
    /// </summary>
    /// <param name="Type">The setting discriminator, e.g. <c>"Enigma"</c>: the <c>type</c> of a setting, the route's
    /// <c>{type}</c>, the stored document's <c>_t</c> and the key of the type's services.</param>
    /// <param name="DisplayName">The name to show to users.</param>
    /// <param name="Description">One sentence on what the cipher is, from the type's Core catalog (D-11).</param>
    /// <param name="Remote">The client's federation remote with the type's UI. The client maps the name to a URL, so the
    /// server never knows where the client is deployed.</param>
    /// <param name="Reciprocal">Whether encrypting the ciphertext again gives the plaintext, so the UI needs no
    /// encrypt/decrypt switch.</param>
    /// <param name="SettingType">The domain setting class.</param>
    /// <param name="DtoType">The wire setting class.</param>
    public sealed record CipherTypeDescriptor(
        string Type,
        string DisplayName,
        string Description,
        string Remote,
        bool Reciprocal,
        Type SettingType,
        Type DtoType);
}
