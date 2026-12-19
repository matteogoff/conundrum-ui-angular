using System.Diagnostics.CodeAnalysis;

namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// The cipher types this server supports, in the order they were registered.
    /// </summary>
    public sealed class CipherTypeRegistry
    {
        private readonly Dictionary<string, CipherTypeDescriptor> _byType = new(StringComparer.OrdinalIgnoreCase);

        /// <summary>
        /// Initializes a new instance of the <see cref="CipherTypeRegistry"/> class.
        /// </summary>
        /// <exception cref="InvalidOperationException">A type is registered twice.</exception>
        public CipherTypeRegistry(IEnumerable<CipherTypeDescriptor> descriptors)
        {
            Types = descriptors.ToList();
            foreach (var descriptor in Types)
            {
                if (!_byType.TryAdd(descriptor.Type, descriptor))
                {
                    throw new InvalidOperationException($"Cipher type '{descriptor.Type}' is registered more than once.");
                }
            }
        }

        /// <summary>
        /// Every supported type.
        /// </summary>
        public IReadOnlyList<CipherTypeDescriptor> Types { get; }

        /// <summary>
        /// Finds a type by its discriminator, ignoring case. Use the descriptor's
        /// <see cref="CipherTypeDescriptor.Type"/> to resolve keyed services, because their keys are case-sensitive.
        /// </summary>
        public bool TryFind(string? type, [NotNullWhen(true)] out CipherTypeDescriptor? descriptor)
        {
            descriptor = null;
            return type is not null && _byType.TryGetValue(type, out descriptor);
        }
    }
}
