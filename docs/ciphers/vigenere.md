# The Vigenère cipher

A Vigenère cipher is a Caesar cipher whose shift changes with every letter, and a **key word** says
how. For about 300 years nobody published a way to break it, and it came to be called *le chiffre
indéchiffrable*: the cipher that can't be deciphered.

This page explains the cipher, says where it comes from, lists what Conundrum lets you change, and
ends with a short guide. The [user guide](../ui/user-guide.md#6-using-a-vigenère-setting) has the long
version.

## In short

Each letter of the key word is a shift: A is 0, B is 1, up to Z, which is 25. The first key letter
shifts the first letter of the message, the second shifts the second, and when the word runs out it
starts again. With the key `LEMON`, `HELLO` becomes `SIXZB`:

| Letter | H | E | L | L | O |
| --- | --- | --- | --- | --- | --- |
| Key | L | E | M | O | N |
| Shift | 11 | 4 | 12 | 14 | 13 |
| Becomes | S | I | X | Z | B |

The two Ls come out as X and Z. Counting the most common letter, which breaks a
[Caesar cipher](caesar.md), no longer works.

## Where it comes from

- **Giovan Battista Bellaso**, an Italian, described this cipher in 1553. The name is a mistake:
  in the 19th century it was credited to the French diplomat **Blaise de Vigenère**.
- **Vigenère's own cipher**, from his book of 1586, was a better one. After one agreed letter, the
  message itself carries on as the key. The **Autokey** variant here starts from a key word instead.
- **The Count of Gronsfeld** gave his name to a 17th-century version with a number for a key: each
  digit says how many letters to count forward.
- **Sir Francis Beaufort**, the admiral of the wind scale, gave his name to a variant that was
  published after his death in 1857. An Italian, Giovanni Sestri, had described it in 1710. It takes
  the letter away from the key, so the same steps both encrypt and decrypt.
- **The Confederate army** used a Vigenère in the American Civil War, sometimes on a brass cipher
  disk, with keys such as `COMPLETE VICTORY`. The Union's codebreakers solved a number of the
  messages they intercepted.
- **It was broken in 1863**, when the retired Prussian officer Friedrich Kasiski published a general
  method.
  Charles Babbage had found one about ten years earlier and never published it.

## What you can change

A new Vigenère setting uses the plain Vigenère with the key `LEMON`, and it works as it is. Most people
only change the key.

**The basics** are always in view:

| Option | What it does | A new setting has |
| --- | --- | --- |
| **Key** | The key word, up to 40 letters. A longer key is harder to break | `LEMON` |
| **Variant** | Which of the five ciphers below to use | Vigenère |

**The rest** is one box in the top part of the form:

| Option | What it does | A new setting has |
| --- | --- | --- |
| **Characters that pass through unchanged** | Characters the cipher leaves alone, such as a space. They don't use up a key letter | A space |

The five variants, each with its key and what it makes of `HELLOWORLD`:

| Variant | What is different | Key | `HELLOWORLD` becomes |
| --- | --- | --- | --- |
| **Vigenère** | Adds the key to the letter | `LEMON` | `SIXZBHSDZQ` |
| **Gronsfeld** | The key is a number, and each digit is a shift | `31415` | `KFPMTZPVMI` |
| **Beaufort** | Takes the letter away from the key. It undoes itself | `LEMON` | `EABDZPQVDK` |
| **Variant Beaufort** | Takes the key away from the letter | `LEMON` | `WAZXBLKFXQ` |
| **Autokey** | After the key word, the message itself is the key | `LEMON` | `SIXZBDSCWR` |

## Quick guide

1. Open **Settings** and pick the **Vigenère** card under **Cipher type**.
2. Type your own **Key** over `LEMON`. Leave **Variant** alone unless you want one of the others.
3. Type `HELLO` in the **Test** panel. With the key `LEMON` you should see `SIXZB`.
4. Give the setting a **Name** and choose **Save setting**.
5. Choose **New message** on the saved setting. Check the switch says **Encrypt**, then type or paste
   your message. The **upcoming key** shows the key letters still to come.
6. To read a message, start a new one on the same setting, switch to **Decrypt**, and type the
   ciphertext. A Beaufort message has no switch: either direction reads it.

## How it is broken

- **Find the length of the key.** Letters that are one key length apart share a shift. When the same
  piece of text meets the same piece of key twice, the ciphertext repeats, and the distance between
  the repeats is a multiple of the key length. This is Kasiski's method.
- **Then break each shift as a Caesar.** With a key of five letters, every fifth letter is one Caesar
  cipher, and counting letters works again.
- **A longer key is stronger.** A random key as long as the message, used once, can't be broken at
  all. That is the *one-time pad*.
- **Autokey has no repeats to find**, but its key is made of ordinary words from the message, and a
  guessed word gives away the text around it.

## Read more

- [Using a Vigenère setting](../ui/user-guide.md#6-using-a-vigenère-setting) in the user guide.
- [The Caesar cipher](caesar.md), which this one is built from.
- David Kahn, *The Codebreakers* (1967), for Bellaso, Vigenère and Kasiski.
- The American Cryptogram Association's cipher sheets, which the Gronsfeld and Variant Beaufort are
  tested against.
