using System.ComponentModel.DataAnnotations;
using Conundrum.Vigenere;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// A batch of key presses on a Vigenère machine, for <c>POST /api/v2/ciphers/vigenere/keys</c>. The server keeps no
    /// session: the request carries the machine and where it is in its key, and the response says where it ends up.
    /// </summary>
    public class VigenereKeysRequest : CipherKeysRequest<VigenereSettingDto>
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
        /// <c>"encrypt"</c> or <c>"decrypt"</c>. Always required, though a variant whose catalog entry is
        /// <c>reciprocal</c> gives the same letters for both.
        /// </summary>
        [Required]
        [RegularExpression($"^({Encrypt}|{Decrypt})$", ErrorMessage = "Direction must be 'encrypt' or 'decrypt'.")]
        public string Direction { get; set; } = string.Empty;

        /// <summary>
        /// The letters of the key in the order they will be used, as the last response gave them. Omit to start from the
        /// beginning of the setting's key.
        /// </summary>
        [StringLength(VigenereCatalog.MaxKeyLength, MinimumLength = 1, ErrorMessage = "The upcoming key must have {2} to {1} characters.")]
        public string? UpcomingKey { get; set; }
    }

    /// <summary>
    /// The result of a batch of key presses on a Vigenère machine.
    /// </summary>
    /// <param name="Steps">One entry per key, in order.</param>
    /// <param name="UpcomingKey">The letters of the key in the order they will be used after the last key press. Send it
    /// with the next batch.</param>
    public record VigenereKeysResponse(IReadOnlyList<VigenereKeyStepDto> Steps, string UpcomingKey);

    /// <summary>
    /// One key press.
    /// </summary>
    /// <param name="Input">The key pressed.</param>
    /// <param name="Output">The letter it became (the key itself for a bypass character).</param>
    /// <param name="UpcomingKey">The letters of the key in the order they will be used after this key press. They are as
    /// many as the key has: a used letter is followed by itself at the end or, for an Autokey, by the plaintext letter.</param>
    public record VigenereKeyStepDto(char Input, char Output, string UpcomingKey);
}
