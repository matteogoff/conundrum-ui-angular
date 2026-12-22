# Simpler forms and teaching text plan

Status: **built**, 2026-12-22. All six phases are done. What is left over is on the
[pending list](../architecture/pending.md).

## What we want

Conundrum should teach a little about each cipher, and a newcomer should be able to make a setting without meeting every
option at once.

- **A short form for each cipher** that works by itself, with the rest in sections that stay closed until wanted.
- **A few sentences about each cipher** in the app: what it does, who used it, and why it fell.
- **A page for each cipher on the docs site**, with its options and a short guide.

It comes from a UX review of 2026-12-22. The proposed screens and the seven questions are drawn in
[Cipher form layouts and decisions](https://claude.ai/artifact/YQVmEdFvnpBmWpbCimFUJ7).

## What the review found

| Problem | Where |
| --- | --- |
| A new user lands on Enigma: about 60 controls, German headings, no explanation | Settings, new setting |
| Nothing says what a cipher is. The type picker is a list of three names, and the app has no link to the docs | Settings |
| Caesar's ready-made ciphers explain themselves only in hover tooltips, which touch and keyboard users never see | Caesar form |
| Caesar puts Map, Keyword and Multiplier before the one control the classic cipher needs, which is labelled "Starting position" | Caesar form |
| The bypass box looks empty when it holds a space, and Enigma has no such box | All forms |
| Enigma's start is set in two places on the form | Enigma form |
| Form warnings are plain paragraphs, with no `role="alert"` (U-19) | All forms |

Vigenère is the model to copy: three controls, a description under the choice, and a working example key.

## Decisions

All seven went with the review's recommendation (D-10, D-11).

| Question | Decision |
| --- | --- |
| Where the About text lives | Core's catalogs, with the other reference data (C-13) |
| A one-sentence description on the type list | Yes. `GET /api/v2/ciphers` gains `description` |
| Which type a new user lands on | Caesar. The server lists the types simplest first |
| Bypass characters | In the shared part of the form, next to Name and Summary |
| Enigma's "Starting positions" text box | Removed. The Start wheels do the same |
| Caesar's "Start" | "Shift" in the form, with the number beside the letter. The saved setting doesn't change |
| Starter settings for a new user | A Caesar and a Vigenère join the two Enigmas |

Assumed, and easy to change later:

- A section's open or closed state isn't kept after a reload. Keeping it would add it to the draft store (U-11).
- The address of the docs site is a constant in the host. It is the same for every environment.
- Enigma's model notes move from the client into Core with the About text.

## The layouts

**What every type shares**, owned by the Settings page: the type picker, Name, Summary and the bypass characters.

- The picker is a row of cards. Each has the type's name and its one-sentence description from the API.
- Bypass characters get a plainer label, "Characters that pass through unchanged", and show a space as `␣`.

**What stays on show, and what closes:**

| Type | Always shown | In sections |
| --- | --- | --- |
| Caesar | The ready-made ciphers with the description of the one in use, the shift, the alphabet strip | **Mixed alphabet** (map, keyword, multiplier, Random map) and **Moving shift** (step) |
| Vigenère | Variant and key | Nothing |
| Enigma | The chosen model and its facts, rotor order, start, plugboard pairs with Random 10 and Clear | **Change model** (the twelve cards), **Plugboard board** (the 26 sockets), **Rings and reflector**, **Uhr and UKW-D** |

Each form also opens with an **About** panel: 60 to 80 words and a link to the cipher's page on the docs site.

## How a section behaves

One component in `cipher-kit`, `cipher-section`, used by every plug-in as the letter wheel is. It is not part of
`CipherPlugin`, so the contract doesn't change (U-17).

- It is the browser's own `<details>` and `<summary>`, so it works from the keyboard (U-26) and find-in-page opens it.
- **Closed, it says what is inside.** The plug-in gives it a line: the default in plain words, or whatever isn't the
  default. A ready-made cipher that changes a hidden value changes that line, so nothing changes out of sight.
- **It opens itself when something inside is wrong**, and never closes by itself. Focus doesn't move. The warning has
  `role="alert"`.
- Its heading is at least 44 px tall, and the line wraps on a phone (U-27). There is no animation.
- Its spec uses a made-up form (U-18).

## Where the text lives

| Text | Lives in | Reaches the page by |
| --- | --- | --- |
| One sentence for each type | The type's Core catalog, `About.Summary` | `Add<Type>()` passes it to the descriptor, and `GET /api/v2/ciphers` returns it as `description` |
| The About paragraph | The type's Core catalog, `About.Description` | The type's catalog, as `about`. The plug-in shows it with `cipher-about` from `cipher-kit` |
| The group and note of each Enigma model | `EnigmaCatalog` | The Enigma catalog, as `group` and `note` on each model |
| The link to the docs page | The plug-in knows its own page. The host supplies the site's address | A token in `cipher-kit`, which the standalone previews leave out |

The pages still never name a cipher (X-4, U-2): the picker shows whatever the API lists.

## Phases

Core merges before the app.

1. **Docs.** A page for each cipher under `docs/ciphers/`, linked from the user guide. **Done.**
2. **Core.** `CipherAbout` in `Conundrum.Crypto`; an `About` on each catalog; `Group` and `Note` on the Enigma models.
   **Done.**
3. **Server.** `description` on the type list; `about` in each catalog; the types listed Caesar, Vigenère, Enigma; a
   Caesar and a Vigenère starter setting. **Done.** Each type now supplies its own starters through
   `ICipherStarterSettings`, which retires an exception in the server guide. Someone who signed in before this keeps the
   settings they have: the new starters go to new users.
4. **Client, shared.** `cipher-section` and `cipher-about` in `cipher-kit`; the picker cards and the bypass box on the
   Settings page. **Done.**
5. **Client, plug-ins.** The Caesar and Enigma forms as above; Vigenère loses its bypass box and gains the About panel.
   **Done.**
6. **Tests and docs.** The E2E page objects, the user guide, the UX page, the guides and the `cipher-kit` README.
   **Done.**

## Risks

| Risk | What we do about it |
| --- | --- |
| A hidden value is wrong and the user can't see why Save fails | A section opens itself for the plug-in's own warnings. A refusal from the server stays one sentence at the top of the form (U-3) |
| A ready-made cipher changes something inside a closed section | The closed line reads the value back |
| A wording change needs a Core pull request | Accepted. The text is short and changes rarely |
| The type order changes which type an old client shows first | It only affects a new, unsaved form |

## Not planned

- **Mapping a server refusal to a field.** It would need a new member on the plug-in contract (U-17).
- **The About panel on the Messages page.** The machine view keeps what it shows today.
- **A direction switch that depends on the variant.** It is one of the proposals on the pending list.
