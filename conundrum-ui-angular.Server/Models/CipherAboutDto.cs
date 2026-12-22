using Conundrum.Crypto;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Wire shape of what a catalog tells a reader about its cipher.
    /// </summary>
    /// <param name="Summary">One sentence. The type list gives the same one as the type's <c>description</c>.</param>
    /// <param name="Description">A short paragraph: what the cipher does, who used it and why it fell.</param>
    public record CipherAboutDto(string Summary, string Description)
    {
        /// <summary>
        /// Maps Core's <see cref="CipherAbout"/>.
        /// </summary>
        public static CipherAboutDto From(CipherAbout about) => new(about.Summary, about.Description);
    }
}
