namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of a supported cipher type.
    /// </summary>
    /// <param name="Type">The type's id: the <c>type</c> of its settings and the <c>{type}</c> of its routes.</param>
    /// <param name="DisplayName">The name to show to users.</param>
    /// <param name="Description">One sentence on what the cipher is, for a list of types.</param>
    /// <param name="Remote">The client's federation remote with the type's UI.</param>
    /// <param name="Reciprocal">Whether encrypting the ciphertext again gives the plaintext.</param>
    public record CipherTypeDto(string Type, string DisplayName, string Description, string Remote, bool Reciprocal);
}
