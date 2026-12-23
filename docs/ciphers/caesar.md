# The Caesar cipher

A Caesar cipher swaps each letter for the one a fixed number of places along the alphabet. It is the
oldest cipher most people meet, and the easiest to break, which makes it the place to start.

This page explains the cipher, says where it comes from, lists what Conundrum lets you change, and
ends with a short guide. The [user guide](../ui/user-guide.md#5-using-a-caesar-setting) has the long
version.

## In short

Pick a number, the **shift**. To encrypt, move every letter that many places along the alphabet, and
go round from Z to A. With a shift of 3, `HELLO` becomes `KHOOR`:

| Letter | H | E | L | L | O |
| --- | --- | --- | --- | --- | --- |
| Shift | 3 | 3 | 3 | 3 | 3 |
| Becomes | K | H | O | O | R |

To decrypt, move each letter back by the same number.

## Where it comes from

- **Julius Caesar**, first century BC. The Roman writer Suetonius says that when Caesar had something
  secret to put in a private letter, he moved every letter three places, so that D stood for A. His
  heir Augustus used a shift of one.
- **Atbash** is older still. It turns the Hebrew alphabet round, first letter for last, and the Book
  of Jeremiah uses it to write *Sheshach* for *Babel*.
- **Al-Kindi**, in ninth-century Baghdad, wrote the earliest known account of the method that breaks
  ciphers of this kind, given enough text: count the letters. The most common letter in the
  ciphertext probably stands for the most common letter of the language.
- **Leon Battista Alberti**, an Italian architect, answered that around 1467 with a cipher disk that
  changed to a new alphabet part-way through a message.
- **Johannes Trithemius**, a German abbot, made the idea simple in 1508 with a table of every shifted
  alphabet, the *tabula recta*: 24 rows in his Latin alphabet, 26 in ours. His cipher moves the shift
  on by one for every letter, so the same letter doesn't always come out the same. The book was
  printed in 1518, after his death.
- **ROT13**, a shift of 13, comes from the Usenet newsgroups of the early 1980s, where it hid jokes and
  spoilers. Thirteen is half the alphabet, so doing it twice brings the text back.

## What you can change

A new Caesar setting is Caesar's own cipher, and it works as it is. Everything else is optional.

**The basics** are always in view:

| Option | What it does | A new setting has |
| --- | --- | --- |
| **Start from** | Buttons that fill in the whole form with a ready-made cipher: Classic Caesar, ROT13, Atbash, Keyword, Identity, Trithemius and Reversed | Classic Caesar |
| **Shift** | The shift, as a letter: A is 0, B is 1, **D** is Caesar's 3. A saved setting's summary calls it **Start** | D |

**The rest** is in two sections that start closed, and one box in the top part of the form:

| Option | Where | What it does | A new setting has |
| --- | --- | --- | --- |
| **Map** | Mixed alphabet | The alphabet the shifted letter is read from. A mixed map makes a *substitution* cipher: 26 letters in any order, each used once. **Random map** shuffles it | A to Z |
| **Keyword** | Mixed alphabet | Fills the map with a word, each letter once, then the rest of the alphabet. `KRYPTOS` gives `KRYPTOSABCDEFGHIJLMNQUVWXZ` | Empty |
| **Multiplier** | Mixed alphabet | Fills the map of an *affine* cipher, which multiplies each letter's number before adding the shift | 1 |
| **Step** | Moving shift | How far the shift moves before each letter. 0 is a fixed shift. 1 is Trithemius's moving one | 0 |
| **Characters that pass through unchanged** | Top of the form | Characters the cipher leaves alone, such as a space | A space |

What the ready-made ciphers make of `HELLO`:

| Cipher | `HELLO` becomes | Why it is interesting |
| --- | --- | --- |
| Classic Caesar | `KHOOR` | The original |
| ROT13 | `URYYB` | Undoes itself |
| Atbash | `SVOOL` | Undoes itself, and has no shift at all |
| Keyword (KRYPTOS) | `ATEEH` | A mixed alphabet you can remember |
| Identity | `IGOPT` | The shift moves: the two Ls come out as O and P |
| Trithemius | `HFNOS` | The same, with the first letter left alone |
| Reversed | `RTLKG` | A moving shift on a backwards alphabet |

## Quick guide

1. Open **Settings**. A new setting starts on the **Caesar** card under **Cipher type**.
2. Leave the form as it is for Caesar's shift of 3, turn the **Shift** wheel for another, or choose a
   ready-made cipher under **Start from**.
3. Type `HELLO` in the **Test** panel. With the classic cipher you should see `KHOOR`.
4. Give the setting a **Name** and choose **Save setting**.
5. Choose **New message** on the saved setting. Check the switch says **Encrypt**, then type or paste
   your message.
6. To read a message, start a new one on the same setting, switch to **Decrypt**, set the same start
   position, and type the ciphertext.

## How it is broken

- **Try every shift.** There are only 25, so a fixed shift falls in minutes by hand.
- **Count the letters.** A mixed map has far too many arrangements to try, but each letter still
  always becomes the same letter. In English, the most common one is probably E. This is Al-Kindi's
  method, and it is why both Ls of `HELLO` coming out as O matters.
- **A moving shift** hides the repeats, but it moves the same way for every message. Anyone who knows
  the method can read it, because there is no secret key.

The [Vigenère cipher](vigenere.md) fixes that last point: a key word decides how the shift moves.

## Read more

- [Using a Caesar setting](../ui/user-guide.md#5-using-a-caesar-setting) in the user guide, with the
  affine cipher worked through.
- Suetonius, *The Twelve Caesars*: Julius Caesar, chapter 56, and Augustus, chapter 88.
- David Kahn, *The Codebreakers* (1967), for the whole history.
- Simon Singh, *The Code Book* (1999), for Al-Kindi and the Arab codebreakers.
