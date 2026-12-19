namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Presses keys on one cipher type's machine. Registered as a keyed scoped service per type; usually derived from
    /// <see cref="CipherKeysHandler{TRequest, TDto, TSetting}"/>.
    /// </summary>
    public interface ICipherKeysHandler
    {
        /// <summary>
        /// The type's request body. The controller reads and validates the body as this type.
        /// </summary>
        Type RequestType { get; }

        /// <summary>
        /// Presses the keys in a request.
        /// </summary>
        /// <param name="request">A validated instance of <see cref="RequestType"/>.</param>
        /// <param name="cancellationToken">Cancels the operation.</param>
        Task<CipherKeysResult> PressAsync(object request, CancellationToken cancellationToken);
    }

    /// <summary>
    /// The outcome of <see cref="ICipherKeysHandler.PressAsync"/>, free of HTTP concerns.
    /// </summary>
    public abstract record CipherKeysResult
    {
        private CipherKeysResult()
        {
        }

        /// <summary>The keys were pressed.</summary>
        /// <param name="Response">The type's response body.</param>
        public sealed record Pressed(object Response) : CipherKeysResult;

        /// <summary>The request can't be carried out as it is.</summary>
        /// <param name="Field">The request field at fault, in camelCase.</param>
        /// <param name="Errors">What is wrong with it.</param>
        public sealed record Invalid(string Field, params string[] Errors) : CipherKeysResult;

        /// <summary>The stored setting doesn't exist or belongs to someone else.</summary>
        public sealed record SettingNotFound : CipherKeysResult;

        /// <summary>The stored setting has been saved since the revision the client has.</summary>
        /// <param name="CurrentRevision">The stored revision.</param>
        public sealed record StaleRevision(int CurrentRevision) : CipherKeysResult;
    }
}
