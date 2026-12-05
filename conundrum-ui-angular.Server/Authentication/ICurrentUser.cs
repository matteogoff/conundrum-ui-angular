namespace conundrum_ui_angular.Server.Authentication
{
    /// <summary>
    /// The signed-in user making the current request.
    /// </summary>
    public interface ICurrentUser
    {
        /// <summary>
        /// The user's stable id: the Entra ID <c>oid</c> claim.
        /// </summary>
        /// <exception cref="InvalidOperationException">There is no signed-in user with an object id.</exception>
        string Id { get; }

        /// <summary>
        /// The user's display name, when the token carries one.
        /// </summary>
        string? DisplayName { get; }

        /// <summary>
        /// The user's sign-in name or email, when the token carries one.
        /// </summary>
        string? Email { get; }
    }
}
