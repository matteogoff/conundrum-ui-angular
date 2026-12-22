# cipher-kit

What the app and the cipher plug-ins agree on. The pages know a cipher only by its `type`; everything else comes from
the federated remote that exposes its plug-in.

| Part | What it does |
| --- | --- |
| `CipherPlugin` | The contract a cipher remote implements and exports as `plugin` from its `./Plugin` module |
| `CipherRegistry` | Loads `GET /api/v2/ciphers`, then each type's plug-in on demand. A type it can't load is `unsupported`. |
| `CipherGateway` | `catalog(type)` (loaded once) and `keys(type, body)`. `HttpCipherGateway` calls the API. |
| `CipherRunner` | Where a setting's machine starts, and what becomes of a row of keys, for any type |
| `MessageStarter` | Opens a message on a saved setting, or re-keys one, with the start state from the plug-in |
| `CipherConfiguratorHostComponent`, `CipherMachineHostComponent` | Render a plug-in's component for a setting or message of any type |
| `LetterWheelComponent`, `KeyboardComponent`, `SegmentedComponent` | Building blocks more than one cipher uses |
| `SectionComponent` (`cipher-section`) | A part of a form that stays closed until it is wanted (D-10). Closed, it shows the `summary` the plug-in gives it; it opens itself while `problem` is set, and never closes by itself. |
| `AboutComponent` (`cipher-about`), `CipherAbout`, `DOCS_URL` | A few sentences about a cipher from its catalog (D-11), with a link to its page on the docs site |
| `KEY_BOARD_STYLES` | Sizes the keyboard's keys to the width there is. A board that must line up with the keys, such as a lampboard, uses the same styles. |
| `styles/theme.css` | Design tokens and base styles, listed in every project's `styles` |

An app sets it up with `provideCipherKit({ loadRemoteModule })`, passing in its own copy of the federation runtime's
`loadRemoteModule`. The host also passes `docsUrl`, the address of the docs site. A remote served on its own leaves
it out, and its About panels then have no link.

Nothing here may mention a particular cipher. Run the tests with `npx nx test cipher-kit`.
