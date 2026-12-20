using System.ComponentModel.DataAnnotations;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// A batch of key presses on a Caesar machine, for <c>POST /api/v2/ciphers/caesar/keys</c>. The server keeps no
    /// session: the request carries the machine and where it is, and the response says where it ends up.
    /// </summary>
    public class CaesarKeysRequest : CipherKeysRequest<CaesarSettingDto>
    {
        /// <summary>
        /// The <see cref="Direction"/> that turns plaintext into ciphertext.
        /// </summary>
        public const string Encrypt = "encrypt";

        /// <summary>
        /// The <see cref="Direction"/> that turns ciphertext back into plaintext.
        /// </summary>
        public const string Decrypt = "decrypt";

        /// <summary>
        /// <c>"encrypt"</c> or <c>"decrypt"</c>. Required, because the cipher isn't reciprocal.
        /// </summary>
        [Required]
        [RegularExpression($"^({Encrypt}|{Decrypt})$", ErrorMessage = "Direction must be 'encrypt' or 'decrypt'.")]
        public string Direction { get; set; } = string.Empty;

        /// <summary>
        /// The position letter before the first key, as the last response gave it. Omit to start from the setting's
        /// starting position.
        /// </summary>
        [StringLength(1, MinimumLength = 1, ErrorMessage = "The position must be a single letter A-Z.")]
        [RegularExpression("^[A-Za-z]$", ErrorMessage = "The position must be a single letter A-Z.")]
        public string? Position { get; set; }
    }

    /// <summary>
    /// The result of a batch of key presses on a Caesar machine.
    /// </summary>
    /// <param name="Steps">One entry per key, in order.</param>
    /// <param name="Position">The position letter after the last key. Send it with the next batch.</param>
    public record CaesarKeysResponse(IReadOnlyList<CaesarKeyStepDto> Steps, char Position);

    /// <summary>
    /// One key press.
    /// </summary>
    /// <param name="Input">The key pressed.</param>
    /// <param name="Output">The letter it became (the key itself for a bypass character).</param>
    /// <param name="Position">The position letter after this key. It moves on by the setting's step before each
    /// letter, so this is the shift the letter was encoded with.</param>
    public record CaesarKeyStepDto(char Input, char Output, char Position);
}
