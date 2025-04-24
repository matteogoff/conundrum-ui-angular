namespace conundrum_ui_angular.Server.Models
{
    public class CipherSettings
    {
        public DateOnly Date { get; set; }

        // Simplified collection initialization (IDE0028)
        public List<RotorSetting> Rotors { get; set; } = new();

        // Simplified 'new' expression (IDE0090)
        public ReflectorSetting Reflector { get; set; } = new();

        // Simplified 'new' expression (IDE0090)
        public PlugBoardSetting Plugboard { get; set; } = new();

        // Added 'required' modifier to ensure non-nullable property is initialized (CS8618)
        public required string Name { get; set; }

        public string? Summary { get; set; }
    }
}
