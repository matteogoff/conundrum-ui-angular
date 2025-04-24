namespace conundrum_ui_angular.Server.Models
{
    public class RotorSetting
    {
        // Name of the rotor, made public to allow external access
        public string Name { get; set; } 

        // Current position of the rotor
        public int Position { get; set; }

        // Ring setting of the rotor, used for encryption configuration
        public int RingSetting { get; set; }

        // Mapping of characters for the rotor
        public string Map { get; set; }

        // Notches indicating turnover positions
        public string Notches { get; set; }
    }
}
