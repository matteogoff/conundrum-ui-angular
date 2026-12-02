namespace conundrum_ui_angular.Server.Models
{
    public class EncodeResponse
    {
        /// <summary>
        /// The message that was encoded, as received.
        /// </summary>
        public string Input { get; set; } = string.Empty;

        /// <summary>
        /// The encoded output.
        /// </summary>
        public string Output { get; set; } = string.Empty;

        /// <summary>
        /// The rotor positions after encoding, keyed by <c>"{index}:{rotor name}"</c>.
        /// </summary>
        public Dictionary<string, char> Positions { get; set; } = new();
    }
}
