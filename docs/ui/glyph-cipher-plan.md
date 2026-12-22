# Glyph cipher: plan

Status: **planned**, 2026-12-20. Nothing here is built. The open steps are on the
[pending work](../architecture/pending.md) list, and the choices behind them are decision
[D-9](../architecture/decisions.md).

## What we want

A user makes a cipher of their own by giving each letter a symbol: a rune, an Ogham stroke, a chess piece. They pick from
symbols that the app supplies, in fonts that are free to use and that the app ships.

It is a new cipher type, `Glyph`, with **one symbol for each letter**.

In this plan `A` to `F` become the first six runes of the older futhark, ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ, so `DECADE` is written ᚨᚱᚦᚠᚨᚱ.

## Decisions

| Topic | Decision |
| --- | --- |
| What a glyph is | A real Unicode character. Not a letter shown in a symbol font: there, copying the output would paste the plaintext. |
| Fonts | Shipped with the app, under an open licence. Not the fonts installed on the device, which the reader may not have, and no uploads. |
| Symbols for each letter | One, for the foreseeable future |
| Which ciphers | Single replacement only. Glyphs aren't a layer over Enigma or Vigenère. |
| Pigpen, Dancing Men | Not planned. Unicode has neither, so each would need a font of our own. |

One table is enough for more than it looks. A fixed Caesar, an Atbash or a keyword cipher written in symbols is only
another table from letters to symbols, so `Glyph` covers them without a link to the Caesar type.

It is a simple substitution, and counting symbols breaks it. The user guide says so.

## The symbols

Each set was checked twice on 2026-12-20: against what the app does to text, and against the characters in the font.

| Set | Symbols | Font | First version |
| --- | --- | --- | --- |
| Runic | 75 | Noto Sans Runic | Yes |
| Ogham | 26, so exactly one for each letter | Noto Sans Ogham | Yes |
| Braille | 255 | Noto Sans Symbols 2 | A selection |
| Geometric shapes | 96 | Noto Sans Symbols 2 | A selection, without 2 emoji |
| Chess | 12 | Noto Sans Symbols 2 | Yes, to mix with other sets |
| Dingbats | 144 of 191 are in the font | Noto Sans Symbols 2 | A selection, without the emoji |
| Box drawing | 128 | Noto Sans Mono | A selection |

All four fonts are under the SIL Open Font License 1.1, which allows shipping them with the app if the licence goes with
them.

Left out, and why:

| Symbols | Why not |
| --- | --- |
| Greek lower case, circled a–z | The app upper-cases what is typed, which turns them into other characters |
| Zodiac signs | Browsers draw them as colour emoji by default |
| Alchemical symbols, hieroglyphs, emoji | Each takes two UTF-16 units. The tape, the undo and the server's `char` count one unit for each letter, so a mark on the tape would cut a symbol in half. |
| The Ogham space mark, the empty Braille cell | They look like a space |

**The rule for a catalog symbol:** one UTF-16 unit, unchanged by upper-casing and by Unicode normalisation, not an emoji by
default, not blank, and in its set's font. Tests check every symbol, so a set that breaks the rule can't be added.
Look-alikes, such as a small and a medium square, are kept out by hand.

## How it works for the user

1. In **Settings**, choose **Glyph**. A new setting starts with the runes filled in, so it works straight away.
2. Choose a letter, then a symbol from the palette. The palette shows one set at a time, and sets can be mixed.
3. **Fill in order** and **Shuffle** set all 26 from the set shown, if it has that many.
4. The form names the letters that have no symbol and the symbols used twice.
5. In **Messages**, on **Encrypt**, the keys are letters and the tape shows symbols. On **Decrypt**, the keys are the
   symbols. Paste mode takes either, so a copied message can be pasted back.

## Phase 1: what a plug-in can say about its symbols

The only shared change. The pages assume A–Z, and U-29 says that another alphabet comes from the plug-in. `CipherPlugin`
gains three **optional** members, so Enigma and Caesar behave as they do now:

| Member | Used for | Without it |
| --- | --- | --- |
| The symbols of a setting | Grouping the output in fives, as letters are | Only A–Z is grouped |
| The font family for a setting | The tape, Paste mode, the Test panel, the keyboard and the summary line | `--mono` |
| The name of a symbol | What a screen reader says: "A became runic letter fehu" | The character itself |

- `cipher-keyboard` takes the font and the names as inputs.
- The specs use a made-up cipher with symbols of its own (U-18).
- The contract is a breaking surface (U-17), so the cipher-kit README and the guide change with it, and U-29 says what the
  plug-in now supplies.

**To prove first:** that a remote can load a font for the whole page. The plan is for the plug-in to add its fonts with the
browser's `FontFace` API when it loads, at an address relative to its own remote, so no page or theme file names a
cipher's font. Try it in the production build too, where remotes are under `/remotes/`.

## Phase 2: the `Glyph` type

### Core: `Conundrum.Glyph`

- `GlyphMachineSetting` holds `Symbols`, a string of 26 characters in the order A–Z, and `BypassCharacters`. It is the
  same shape as Caesar's map. Its `MachineType` is `"Glyph"`, and is permanent (X-8).
- `GlyphMachine` has `Encode` (letter to symbol) and `Decode` (symbol to letter). It isn't reciprocal (C-12). Nothing
  moves, so `GetPositions()` is empty and `Reset()` has nothing to undo.
- `GlyphCatalog` holds the sets: an id, a name, a font id, and each symbol with its spoken name (C-13). Core knows font
  ids, not font files.
- `GlyphSettingValidator` wants 26 different symbols, all from the catalog, and bypass characters that are neither
  letters nor symbols in use.

### Server

`Ciphers/Glyph/`, `AddGlyph()` and a class map, as the [server guide](../../conundrum-ui-angular.Server/CLAUDE.md) lists
under "A new cipher type". A keys request carries the direction and no position.

### Client: `cipherGlyph`

- A remote in `apps/cipher-glyph` on port **50760**, as the [client guide](../../conundrum-ui-angular.client/CLAUDE.md)
  lists.
- The four fonts as WOFF2, cut down to the catalog's symbols, with their licence files beside them. Uncut, the largest is
  1.2 MB.
- The configurator has the 26 letters with their symbols, and the palette. Both are native buttons with spoken names, so
  they work from the keyboard (U-26), and the palette wraps on a phone (U-27).
- The machine view has the **Encrypt / Decrypt** switch, the table, and a keyboard of letters or symbols.

### Tests

- Core: both directions, the validator's refusals, and the rule for a catalog symbol.
- The font files hold every catalog symbol. Without this, a missing one shows as an empty box.
- Server: a Glyph setting saved and read back through MongoDB, and keys in both directions.
- Browser: make a cipher, encrypt, copy, paste back and decrypt.
- The user guide gains a section.

## Order

Phase 0 of the [Caesar and Vigenère plan](caesar-and-vigenere-plan.md) is done: it moved the alphabet checks
where this type can use them. Phases 1 and 2 are done too, and nothing here needs them.

## Not planned

- **Several symbols for one letter**, which hides how often a letter is used. It would need a new setting shape and a
  state that remembers which symbol is next.
- **Symbols of two UTF-16 units.** They need a tape that counts characters, and a conversion for open messages.
- **Sharing a cipher.** Settings are private to each user (X-5), so the reader has to make the same table. A printable key
  sheet would be a small first step.
