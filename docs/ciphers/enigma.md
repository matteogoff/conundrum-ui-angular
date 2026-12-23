# The Enigma machine

The Enigma is a cipher machine with a keyboard, a set of wired wheels called **rotors**, and a panel of
lamps. Press a key and a lamp lights: that is the letter to write down. The rotors turn with every
key, so the same letter comes out differently each time. Germany's armed forces used it throughout the
Second World War.

This page explains the machine, says where it comes from, lists what Conundrum lets you change, and
ends with a short guide. The [user guide](../ui/user-guide.md) has the long version, worked through
with a real key from 1941.

## In short

Pressing a key sends an electric current through the machine:

1. through the **plugboard**, which swaps some pairs of letters;
2. through three **rotors**, each of which swaps every letter for another;
3. into the **reflector**, which sends it back through the rotors by a different path;
4. through the plugboard again, and on to a lamp.

Before each letter, the right-hand rotor turns one place. Now and then it turns the middle one, which
now and then turns the left one, as the wheels of a mileage counter do. So the wiring is different
for every letter. On a new Enigma setting, `HELLO` becomes `ILBDA`, and the two Ls come out as B and D.

Two things follow from the reflector:

- **The machine undoes itself.** Set it the same way, type `ILBDA`, and `HELLO` lights up. There is no
  decrypt mode.
- **A letter never becomes itself.** Type L and any lamp may light except L. That turned out to be the
  machine's great weakness.

## Where it comes from

- **Arthur Scherbius**, a German engineer, patented the machine in 1918 and from 1923 offered it to
  banks and businesses, under the name Enigma.
- **The German Navy** adopted it in 1926 and the **Army** within two years. The Army's version gained
  the plugboard in 1930, and as the *Enigma I* it was the Army and Air Force machine through the war.
- **Poland broke it first.** In December 1932 the mathematician Marian Rejewski worked out the
  rotors' wiring, with papers bought by French intelligence. He, Jerzy Różycki and Henryk Zygalski
  read German messages for years. In July 1939, weeks before the invasion, they gave everything they
  knew to Britain and France.
- **Bletchley Park** carried on in Britain. Alan Turing designed a machine, the *Bombe*, that tested
  rotor settings against a guessed piece of the message, and Gordon Welchman made it far more powerful. The
  first ran in 1940.
- **The U-boats' four-rotor Enigma**, the *M4*, came into use in February 1942 and shut Bletchley out
  until that December. Papers taken from the sinking U-559 in October let them back in.
- The intelligence it gave was called **Ultra**, and Britain kept it secret until 1974.

## What you can change

A new Enigma setting is an Enigma I with rotors I, II and III, and it works as it is. What you set is
what an operator read off the daily **key sheet**.

**The basics** are always in view:

| Option | What it does | A new setting has |
| --- | --- | --- |
| **Rotors** (*Walzenlage*) | Which rotors go in the machine, and in what order. The M4 has a fourth slot for its Greek wheel, Beta or Gamma, which never turns | I, II, III |
| **Start** (*Grundstellung*) | The letter each rotor shows when a message begins | A, A, A |
| **Plugboard pairs** (*Steckerbrett*) | Cables that swap pairs of letters, typed as pairs. Ten was usual | No cables |

**The rest** is in sections that start closed, and one box in the top part of the form:

| Option | Where | What it does | A new setting has |
| --- | --- | --- | --- |
| **Model** | Change model | Which of the twelve machines to use. See below | Enigma I |
| **Sockets** | Plugboard board | The plugboard itself, to plug cables by clicking. It stays in step with the pairs you type | No cables |
| **Reflector** (*Umkehrwalze*) | Rings and reflector | Which reflector is fitted. On some models it can be turned as well | B |
| **Ring** (*Ringstellung*) | Rings and reflector | Turns a rotor's wiring against its letters, which also moves the point where it turns its neighbour | 01, 01, 01, which is A, A, A |
| **Uhr** | Uhr and UKW-D | A box on the plugboard cables with a dial of 40 positions, each of which wires the cables differently | Only on the Enigma I |
| **UKW-D wiring** | Uhr and UKW-D | A reflector whose wires are plugged from the key sheet | Only with reflector D |
| **Characters that pass through unchanged** | Top of the form | Characters the machine passes on without turning a rotor | A space and a hyphen |

The twelve models, in the groups the form shows:

| Group | Models | What sets them apart |
| --- | --- | --- |
| Army and Air Force | Enigma I | Three rotors from five, and a plugboard |
| Navy | M3, M4, T | Eight rotors to choose from. The M4 adds the Greek wheel. The T was made for messages between the German and Japanese navies |
| Commercial | D, K, Swiss-K, Railway (two wirings) | No plugboard, and a reflector you can set |
| Counter machines | G31, G-312, G-260 | Wheels that move like a mileage counter, and a reflector that turns too. The Abwehr, German military intelligence, was their best-known user |

The [models reference](../ui/enigma-models-reference.md) has every wiring and its sources.

## Quick guide

1. Open **Settings** and pick the **Enigma** card under **Cipher type**.
2. Leave the form as it is, or drag other rotors from the **Rotor box** into the three slots, turn the
   **Start** wheels, and type some **Plugboard pairs**.
3. Type `HELLO` in the **Test** panel. On an unchanged new setting you should see `ILBDA`.
4. Give the setting a **Name** and choose **Save setting**.
5. Choose **New message** on the saved setting, then type or paste your message. A real Enigma has only
   the 26 letters: operators wrote `X` for a space or a full stop, and spelled out numbers.
6. To read a message, start a new one on the same setting, with the same start positions, and type the
   ciphertext. The plaintext lights up.

The sender and the reader need the same setting and the same start positions. On a real machine the
operator chose new start positions for every message; the user guide shows
[how they were sent](../ui/user-guide.md#36-optional-the-wartime-message-key-procedure).

## How it was broken

An Enigma I has about 159 million million million settings, far too many to try. It was broken
through the way it was built and the way it was used:

- **A letter never becomes itself.** If you can guess a phrase in the message, such as a weather
  report's `WETTER`, you can slide it along the ciphertext and rule out every place where a letter
  would meet itself.
- **Guessed phrases**, called *cribs*, gave the Bombe something to test. Messages full of stock phrases
  and routine reports made them easy to find.
- **Operators took short cuts**: lazy start positions such as `AAA`, or a girlfriend's initials.
- **Captured key sheets and machines** filled the gaps, above all for the Navy.

## Read more

- The [user guide](../ui/user-guide.md), from a first setting to the wartime message-key procedure.
- The [Enigma models reference](../ui/enigma-models-reference.md), with wirings, test messages and
  sources.
- [Crypto Museum](https://www.cryptomuseum.com/crypto/enigma/), for photographs and the history of
  every model.
- Simon Singh, *The Code Book* (1999), for the story of the Polish and British codebreakers.
