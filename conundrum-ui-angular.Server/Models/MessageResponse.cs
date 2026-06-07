namespace conundrum_ui_angular.Server.Models
{
    public class MessageResponse
    {
        /// <summary>
        /// The input string to be encoded.
        /// </summary>
        public string Input
        {
            get;
            set;
        }


        /// <summary>
        /// The encoded output message.
        /// </summary>
        public string Output
        {
            get; 
            set;
        }

        /// <summary>
        /// The Rotor positions of the Enigma machine after encoding.
        /// </summary>
        public Dictionary<byte, char> Positions
        {
            get;
            set;
        }
    }
}
