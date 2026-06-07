namespace conundrum_ui_angular.Server.Models
{
    public class EncodeResponse
    {
        /// <summary>
        /// The input character to be encoded.
        /// </summary>
        public string Input
        {
            get;
            set;
        }

        /// <summary>
        /// The encoded output character.
        /// </summary>
        public string Output
        {
            get; 
            set;
        }

        /// <summary>
        /// The Rotor positions of the Enigma machine after encoding.
        /// </summary>
        public Dictionary<string, char> Positions
        {
            get;
            set;
        }
    }
}
