namespace conundrum_ui_angular.Server.Models
{
    public class EncodeResponse
    {
        /// <summary>
        ///     
        /// </summary>
        public string Message
        {
            get;
            set;
        }

        public string Output
        {
            get; 
            set;
        }

        public Dictionary<byte, char> Positions
        {
            get;
            set;
        }
    }
}
