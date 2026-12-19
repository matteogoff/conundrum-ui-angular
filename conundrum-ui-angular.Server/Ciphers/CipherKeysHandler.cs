using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Models;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// The part of pressing keys that is the same for every cipher type: finding the setting, checking its revision
    /// and recording that it was used. A type only supplies <see cref="Press"/>.
    /// </summary>
    /// <typeparam name="TRequest">The type's request body.</typeparam>
    /// <typeparam name="TDto">The type's wire setting.</typeparam>
    /// <typeparam name="TSetting">The type's domain setting.</typeparam>
    public abstract class CipherKeysHandler<TRequest, TDto, TSetting> : ICipherKeysHandler
        where TRequest : CipherKeysRequest<TDto>
        where TDto : CipherSettingDto
        where TSetting : CipherSetting
    {
        private readonly ICipherSettingsRepository _repository;
        private readonly CipherSettingMapper _mapper;
        private readonly ICurrentUser _currentUser;
        private readonly TimeProvider _time;

        /// <summary>
        /// Initializes a new instance of the <see cref="CipherKeysHandler{TRequest, TDto, TSetting}"/> class.
        /// </summary>
        protected CipherKeysHandler(ICipherSettingsRepository repository, CipherSettingMapper mapper, ICurrentUser currentUser, TimeProvider time)
        {
            _repository = repository;
            _mapper = mapper;
            _currentUser = currentUser;
            _time = time;
        }

        /// <inheritdoc />
        public Type RequestType => typeof(TRequest);

        /// <inheritdoc />
        Task<CipherKeysResult> ICipherKeysHandler.PressAsync(object request, CancellationToken cancellationToken)
            => PressAsync((TRequest)request, cancellationToken);

        /// <summary>
        /// Presses the keys in a request. Typing on a stored setting records today as its last-used date, but doesn't
        /// change its revision.
        /// </summary>
        public async Task<CipherKeysResult> PressAsync(TRequest request, CancellationToken cancellationToken)
        {
            if ((request.Setting is null) == string.IsNullOrEmpty(request.CipherSettingId))
            {
                return new CipherKeysResult.Invalid("setting", "Give either a setting or a cipherSettingId, but not both.");
            }

            if (request.Setting is not null)
            {
                return _mapper.TryToDomain(request.Setting, out var inline, out var errors)
                    ? Press((TSetting)inline, request)
                    : new CipherKeysResult.Invalid("setting", errors.ToArray());
            }

            var stored = await _repository.GetAsync(_currentUser.Id, request.CipherSettingId!, cancellationToken);
            if (stored is null)
            {
                return new CipherKeysResult.SettingNotFound();
            }
            if (stored is not TSetting)
            {
                return new CipherKeysResult.Invalid("cipherSettingId", $"This setting is for another cipher type, '{stored.Type}'.");
            }
            if (request.Revision is int revision && revision != stored.Revision)
            {
                return new CipherKeysResult.StaleRevision(stored.Revision);
            }

            var result = Press((TSetting)_mapper.Upgrade(stored), request);
            var today = DateOnly.FromDateTime(_time.GetUtcNow().UtcDateTime);
            if (result is CipherKeysResult.Pressed && stored.Date < today)
            {
                await _repository.TouchAsync(_currentUser.Id, stored.Id!, today, cancellationToken);
            }
            return result;
        }

        /// <summary>
        /// Builds the machine, moves it to the state in the request and presses the keys.
        /// </summary>
        /// <param name="setting">The setting, in the current shape. It belongs to this request, so its machine state
        /// may be changed.</param>
        /// <param name="request">The request.</param>
        /// <returns><see cref="CipherKeysResult.Pressed"/> or <see cref="CipherKeysResult.Invalid"/>.</returns>
        protected abstract CipherKeysResult Press(TSetting setting, TRequest request);
    }
}
