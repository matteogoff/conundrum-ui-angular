# shared-domain

What the host and the pages share, for settings and messages of any cipher type.

| Part | What it does |
| --- | --- |
| `CipherSettingBase`, `Message` | The fields every setting has, and a message with its own copy of one |
| `CipherApiService` | The HTTP calls for saved settings |
| `describeApiError` | Turns a failed call into one readable sentence |
| `DescribedError` | A failure the client found itself, whose message is already written for the user |
| `CiphersRepository` | Saved settings, kept in step with the API and with other browser tabs |
| `MessagesRepository` | The open messages: typing, undo, the start lock, re-keying |
| `WorkspaceService` | Gives each browser tab its own messages and keeps them in localStorage, per account |
| `SettingDraftRepository` | The Settings page's unsaved form |

The stores are module-level, and this library is a federation singleton, so the host and every remote see the same data.
The design is in [enigma-ui-state.md](../../../docs/ui/enigma-ui-state.md).

Nothing here may mention a particular cipher. Run the tests with `npx nx test shared-domain`.
