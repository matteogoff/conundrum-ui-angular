# Conundrum user guide

The Enigma examples use a real wartime key: the Army message of 7 July 1941 ("Barbarossa",
reference **A2** in [enigma-models-reference.md](enigma-models-reference.md)).

**Contents**

1. [Initial sign-up and setup](#1-initial-sign-up-and-setup)
2. [Changing a cipher setting](#2-changing-a-cipher-setting)
3. [Encrypting a message](#3-encrypting-a-message)
4. [Decrypting a message](#4-decrypting-a-message)
5. [Using a Caesar setting](#5-using-a-caesar-setting)
6. [Using a Vigenère setting](#6-using-a-vigenère-setting)
7. [Managing your messages](#7-managing-your-messages)
8. [Troubleshooting](#8-troubleshooting)

New to a cipher? Each type has a short page of its own, with what it is, where it comes from, what you
can change and a six-step guide: [Caesar](../ciphers/caesar.md), [Vigenère](../ciphers/vigenere.md) and
[Enigma](../ciphers/enigma.md).

## Getting around

Conundrum has two pages, both in the top bar:

| Page | What it is for |
| --- | --- |
| **Settings** | The key sheet. Create, edit and delete your **cipher settings**, and try one out before you save it. This is the only place a setting can change. |
| **Messages** | The machine. Each message is a tab, started from a saved setting. You type on it, and the tape records what goes in and out. |

The top bar also shows **Active message** (the message tab you are typing on) and **Sign out**.

Conundrum has three cipher types:

- **Enigma** is **reciprocal**: the same setting, started from the same rotor positions, turns
  plaintext into ciphertext and ciphertext back into plaintext. Encrypting and decrypting are the
  same action. All that matters is that both ends start from the same key.
- **Caesar** is usually **not reciprocal**. To read a Caesar message you switch the machine to
  **Decrypt**, with the same setting and start position as the sender. See
  [section 5](#5-using-a-caesar-setting).
- **Vigenère** takes its shifts from a key word. Its relatives (Gronsfeld, Beaufort, Variant Beaufort,
  Autokey, Porta and Quagmire III) are variants of the same type. All but the Beaufort and the Porta
  need **Decrypt** to be read. See
  [section 6](#6-using-a-vigenère-setting).

Encryption always happens on the Conundrum server, so you need to be online and signed in.

---

## 1. Initial sign-up and setup

### 1.1 Sign in (this is also how you sign up)

There is no separate registration form. Conundrum uses Microsoft sign-in, so any **personal
Microsoft account** (Outlook.com, Hotmail, Live, Xbox) or **work or school account** will do.

1. Open the Conundrum site.
2. You are sent to the Microsoft sign-in page. Enter your account and password (and MFA, if your
   account uses it).
3. On your first visit Microsoft may ask you to let Conundrum sign you in and read your basic
   profile. Choose **Accept**.
4. You return to Conundrum.

You stay signed in in that browser until you choose **Sign out** or the session expires.

### 1.2 What happens on your first visit

Your account is created automatically on your first request:

- Four **starter settings** are copied into your account: **Classic Caesar**, **Vigenère with the
  key LEMON**, **One rotor preset** and **Three rotor preset** (the last two are Enigmas). They are
  yours to use, edit or delete; changing them never affects anyone else. An account that already
  existed keeps the settings it has.
- Your settings are **private**. Nobody else can see or use them, and you can't see theirs.
- You can store up to **50** cipher settings.

### 1.3 Find your way around Settings

Go to **Settings**. The **Saved settings** list shows every setting you own, of every type. Each
one has a type badge (**Enigma**, **Caesar** or **Vigenère**) and a one-line summary of its key, plus three
actions:

- **Edit** loads it into the form.
- **New message** opens the **Messages** page with a new message on that setting.
- **Delete** removes it.

A setting of a type this version of the app can't handle is greyed out and marked **Not supported
in this version**. You can't edit it or start a message from it, but it stays in your account.

The form beside the list starts on a new setting. Its top part is the same for every cipher:

- **Cipher type**: one card for each type, simplest first, with a line that says what it is. A new
  setting starts on **Caesar**. Picking another card swaps the lower part of the form.
- **Name** and **Summary**: how the setting shows in your list.
- **Characters that pass through unchanged**: such as a space or a full stop. The machine passes them
  on as typed, and they don't move a shift, use up a key letter or turn a rotor. A space shows as
  `␣` in the box.

Below that comes the cipher's own part. It opens with a short **About** panel (what the cipher is and
where it comes from, with a link to its page in these docs), then the few controls most settings
need. The rest are in **sections** that start closed. A closed section's heading says what is in it
at the moment, such as `Step 0: the shift stays put`, so you can leave it shut. A section opens by
itself when something in it needs fixing.

### 1.4 Create your first Enigma setting

We'll enter the 1941 key sheet. In **Settings**, pick the **Enigma** card under **Cipher type**.

**Model.** The form starts on **Enigma I**, the Army and Air Force machine, which is the one we want.
The card says when it was used, and the labels under it list what it has: three rotors chosen from
five, a fixed reflector and a plugboard. For another model, open **Change model**: the twelve models
are grouped by who used them.

**Rotors and start** (Walzenlage · Grundstellung):

1. Drag **II**, **IV** and **V** from the **Rotor box** into the left, middle and right slots. You can
   also click a slot, then click a rotor. A rotor already in use is greyed out in the box.
2. Set each rotor's **Start** wheel: **B, L, A**. These are the letters that show in the machine's
   windows when a new message starts.

To turn a wheel, scroll on it, drag it, use ▲/▼, press ↑/↓, or type a letter to jump straight to it.

**Plugboard pairs** (Steckerbrett): type `AV BS CG DL FU HZ IN KM OW RX`.

- **Random 10** plugs ten random cables, **Clear** removes them all, and the counter shows how many
  are in use (10 is usual; 13 is the maximum).
- To plug cables by hand, open **Plugboard board**. Click one socket, then another, to plug a cable
  between them, and click a plugged socket to unplug it. The box and the board stay in step.

**Rings and reflector** (Ringstellung · Umkehrwalze). Open this section:

1. Reflector **B** is already chosen.
2. Set each rotor's **Ring** wheel: **02, 21, 12**. The **A–Z / 01–26** switch changes the display,
   so this is the same as **B, U, L**.

The last section, **Uhr and UKW-D**, holds two late-war extras. It shows only for the models that
took them, and this key doesn't use either.

The line above **Save setting** is the key sheet in short, so you can check everything at a glance.

### 1.5 Try it before you save

The **Test** panel in the form lets you type a few letters on the setting as it stands, saved or
not. Type `AUFKLXABTEILUNG` and check that the output starts `EDPUDNRGYS`. Clear the panel to
start again from the setting's start positions.

The Test panel is only a check. It never creates a message, and nothing you type there is kept.

### 1.6 Save it

1. **Name**: `Barbarossa 1941`.
2. **Summary**: `Army key, 7 Jul 1941. II-IV-V, UKW B`.
3. Choose **Save setting**. `Saved “Barbarossa 1941”.` appears, and the setting is added to
   **Saved settings**.

Choose **Cancel** to throw the form away and start over instead. Your unsaved form is kept if you go to
**Messages** and come back, or reload the page, in the same browser tab.

---

## 2. Changing a cipher setting

### 2.1 Edit a saved setting

1. Go to **Settings**.
2. In **Saved settings**, choose **Edit** on the setting. Its values load into the form.
3. Change what you need: name, summary, or any of the cipher's own controls.
4. Use the **Test** panel to check the result, if you like.
5. Choose **Save changes**, or **Cancel** to throw your edits away.

**Example.** The next day's key sheet keeps the rotors but rewires the plugboard. Edit
**Barbarossa 1941**, choose **Clear** on the plugboard, enter the new pairs, then **Save changes**.

> **Changing a setting changes the cipher.** Messages encrypted with the old version won't decrypt
> with the new one. To keep both, make a new setting (below) instead of editing.

### 2.2 Keep the original

**Save changes** always changes the setting you opened, its name too. To keep the original, make a
new setting instead of editing.

### 2.3 What happens to messages already using the setting

Each open message keeps its own frozen copy of the key it was started with, so an edit never
changes a message halfway through. Instead, the message shows a banner:

> “Barbarossa 1941” was edited after this message took its copy. **Re-key this message** · **Keep my copy**

- **Re-key this message** loads the new version, resets the machine to its start positions, and
  marks the tape so you can see where the key changed.
- **Keep my copy** carries on with the old key and hides the banner until the next edit.

This works across browser tabs and windows too: an edit made in one tab flags messages in the others.

### 2.4 Delete a setting

Choose **Delete** on the setting in **Saved settings**. Open messages keep their copy and show:

> “Barbarossa 1941” was deleted. This message keeps its copy.

### 2.5 If someone else changed it first

If the same setting was saved from another tab or device since you started editing, **Save
changes** is refused rather than silently overwriting the other change. Conundrum offers to
reload the latest version. Reload it, then make your edit again.

---

## 3. Encrypting a message

### 3.1 Start a message

A **message** is one machine on the **Messages** page, keyed from one saved setting. You can have
several open as tabs. Each has its own machine state, tape and undo history, and typing in one
never moves another, even when both use the same setting.

- From **Settings**: choose **New message** on a saved setting. The message opens straight away.
- From **Messages**: choose **+ New message** and pick a saved setting. The last setting you used
  comes first, so Enter picks it.

A message always starts from a **saved** setting. To use a new or changed setting, save it first.

Start a message on **Barbarossa 1941**. The rotor windows show the start positions, **B L A**. The
line under the keys shows the plugboard (`AV BS CG DL FU HZ IN KM OW RX`). The link above the
machine goes to **Settings**, where you change it. Click the title to give the message a name of its
own.

### 3.2 Choose the start positions

On a real Enigma the key sheet fixes the wheels, rings and plugs, and the operator picks fresh
start positions for each message. Conundrum works the same way:

- **Before the first letter**, you can change the message's start positions. Turn the rotor
  wheels, or use the message-key helper ([3.6](#36-optional-the-wartime-message-key-procedure)).
- **After the first letter**, the start positions are locked.
- **Clear** empties the message and unlocks them again. So does undoing every letter.

Everything else (model, rotors, rings, plugs) comes from the setting. To change any of it, edit the
setting in **Settings**.

### 3.3 Prepare the message

The machine has 26 keys and nothing else: no space, digits or punctuation. Operators wrote:

| Instead of | Write |
| --- | --- |
| space / full stop | `X` |
| `CH` | `Q` (by convention) |
| digits | words: `EINS`, `ZWEI`, … |

The message for this example (the start of the real 1941 report):

```
AUFKLXABTEILUNGX…      ("Aufkl. Abteilung …": reconnaissance battalion …)
```

### 3.4 Type it (Keyboard mode)

1. Make sure **Keyboard** mode is on and the windows read **B L A**.
2. Type the message, either on your own keyboard or by clicking the keys on screen.
   - The right rotor steps **before** each letter is encoded, and the lit lamp is the ciphertext
     letter.
   - A line above the lamps notes a **Turnover** when a rotor carries the next one, and a **Double step**
     when the middle rotor steps twice in a row.
   - The **Tape** records input and output in 5-letter groups. Letters waiting for the server show
     greyed out for a moment.
   - The drawing under the keys traces the last letter: forward path in amber, return in cyan.
   - On the models with a counter (Zählwerk), it counts the letters.
   - If the server can't be reached, the letters wait on the tape. Choose **Try again** when you are
     back online.
3. Made a mistake? **Undo** (or Backspace) removes the last letter **and** turns the rotors back.
4. **Copy output** copies the ciphertext groups to the clipboard.

Starting from **BLA**, `AUFKL XABTE ILUNG` comes out as:

```
EDPUD NRGYS ZRCXN
```

> Typing extra letters moves the rotors on. If you lose track, **Undo** back to the mistake, or
> **Clear** and type the whole message again.

### 3.5 Paste a whole message instead

Switch to **Paste message** mode, paste the text into **Message**, and choose **Encode**. The result
appears below. Paste mode starts from the message's start positions, so set those first if you
want something other than the setting's. The tape and the wheels stay as they are.

Lower case is fine, and spaces and line ends are dropped (or kept, if the setting's bypass
characters include a space). Digits and punctuation are refused unless the setting bypasses them.
Copy the result before you switch to another message: pasted text isn't kept.

### 3.6 Optional: the wartime message-key procedure

Real operators didn't send every message from the key sheet's start position. For each message
they picked a fresh **message key** and sent it, enciphered, in the header. **Message key
procedure**, under the rotor windows, guides you through it. Open it in a new message, before you
type the first letter of the text. Choose **Sending**:

1. **Set the Grundstellung.** Enter a base position, or choose **Random**, and choose
   **Set rotors**. Example: `WXC`.
2. **Choose a message key and type it.** Enter three letters (or **Random**), then **Type it**. The machine
   encrypts it into the **indicator**. Example: message key `BLA` → indicator `KCH`.
3. **Set rotors to BLA.** The windows now show the message key.
4. Type the message as in 3.4.

The panel then shows what to send in front of the message, the Grundstellung in clear and then the
indicator (`WXC KCH`). It stays in view while you type. With the ciphertext groups from the tape, the
whole transmission is:

```
WXC KCH   EDPUD NRGYS ZRCXN …
```

---

## 4. Decrypting a message

Decrypting an Enigma message is the same as encrypting: same setting, same start positions, then
type the **ciphertext**. The lamps show the plaintext. (For Caesar, see
[5.4](#54-decrypt-a-caesar-message), and for Vigenère, [6.4](#64-decrypt-a-vigenère-message).)

### 4.1 Decrypt a message sent from the start position

1. Start a new message on the sender's setting (**Barbarossa 1941**). The windows read **B L A**.
2. Type or paste the ciphertext: `EDPUD NRGYS ZRCXN`. The spaces between groups are skipped, and
   lower case is fine.
3. The output reads `AUFKL XABTE ILUNG`, which is `AUFKL X ABTEILUNG`: *Aufkl. Abteilung*.

### 4.2 Decrypt a message that used a message key

Here is the real intercepted header and the first groups from 7 July 1941:

```
WXC KCH   EDPUD NRGYS ZRCXN UYTPO MRMBO …
```

Start a new message on **Barbarossa 1941**. Open **Message key procedure** and choose **Receiving**:

1. **Enter the Grundstellung** from the header: `WXC`. (**Set rotors** shows it in the windows.)
2. **Enter the received indicator**: `KCH`, then **Type it**. The panel reveals the message key, `BLA`.
3. **Set rotors to BLA.**
4. Type the ciphertext groups. The tape reads:

```
AUFKL XABTE ILUNG XVONX KURTI NOWAX KURTI NOWAX NORDW ESTLX …
```

That is "Aufkl. Abteilung von Kurtinowa, Kurtinowa nordwestl. …" (reconnaissance battalion from
Kurtinowa, north-west of …).

### 4.3 Decrypt a pasted message

In **Paste message** mode, paste the ciphertext into **Message** and choose **Encode**. It's the
same button, because the Enigma is reciprocal. For a message-key message, first set the start
positions to the message key (turn the wheels to **B L A**, or use the **Receiving** helper), then
paste and encode.

---

## 5. Using a Caesar setting

### 5.1 How Conundrum's Caesar works

A Caesar cipher moves every letter along the alphabet. Julius Caesar moved each one three places, so
A becomes D and B becomes E. A new Caesar setting starts with that cipher, and `HELLO` becomes `KHOOR`:

| Letter | H | E | L | L | O |
| --- | --- | --- | --- | --- | --- |
| Shift | 3 | 3 | 3 | 3 | 3 |
| Becomes | K | H | O | O | R |

Three things make up the key:

- The **starting position** is the shift: A is 0, B is 1, and **D** is Caesar's 3.
- The **map** is the alphabet the shifted letter is read from. With a mixed map, A to Z come out in
  a mixed order.
- The **step** says how far the shift moves before each letter. With **0** it never moves.

**A shift that stays is easy to break.** There are only 25 shifts to try, and both Ls became O, so
counting the most common letter gives it away. A mixed map stops the first attack but not the second.

**A shift that moves** hides repeated letters. With step **1**, the plain map and start **A**, the
shift grows by one **before every letter**, and `HELLO` becomes `IGOPT`:

| Letter | H | E | L | L | O |
| --- | --- | --- | --- | --- | --- |
| Shift | 1 | 2 | 3 | 4 | 5 |
| Becomes | I | G | O | P | T |

Now the two Ls come out as O and P, so counting letters no longer works by itself. Johannes
Trithemius described this in 1508 as a table, the *tabula recta*. His version leaves the first letter
unshifted, and the **Trithemius** preset does the same by starting at **Z**, so the shift wraps round
to nothing before the first letter. With it, `HELLO` becomes `HFNOS`.

Encrypting the ciphertext again doesn't usually give the plaintext: `KHOOR` becomes `NKRRU`. To read a
Caesar message, you **Decrypt** it with the same setting and the same start position. ROT13 and Atbash
are exceptions. They undo themselves, so either direction reads them.

### 5.2 Create a Caesar setting

In **Settings**, the **Caesar** card under **Cipher type** is already chosen for a new setting. Fill
in **Name** and **Summary**. For a plain Caesar cipher there is one thing to set:

- **Shift**: turn the wheel to the letter that A should become. **D** is a shift of 3, because A is
  0, B is 1, and so on. The strip below shows the alphabet over the map and marks the shift:
  encrypting turns A into the marked pair's lower letter, B into the next one, and so on.

A saved setting calls the shift **Start** in its summary line, because a moving shift starts there.

**Start from** offers ready-made ciphers. Each sets the map, the shift and the step together, and the
line under the buttons says what the chosen one does. Change anything afterwards and it reads **Your
own cipher**.

| Button | What it does | `HELLO` becomes |
| --- | --- | --- |
| **Classic Caesar** | Shifts every letter by 3 | `KHOOR` |
| **ROT13** | Shifts every letter by 13 | `URYYB` |
| **Atbash** | Turns the alphabet round: A becomes Z | `SVOOL` |
| **Keyword (KRYPTOS)** | Starts the alphabet with a word | `ATEEH` |
| **Identity** | Moves a plain alphabet by one before every letter | `IGOPT` |
| **Trithemius** | The same, with the first letter unshifted | `HFNOS` |
| **Reversed** | Moves a reversed alphabet by one before every letter | `RTLKG` |

The rest is in two sections.

**Mixed alphabet** replaces the plain A to Z:

- **Map**: the 26-letter alphabet the shift moves along. Every letter must appear exactly once; a
  warning names the missing ones, and the section opens itself while the map is incomplete.
- **Keyword**: type a word and the map becomes that word, each letter once, then the rest of the
  alphabet. It changes only the map. For the plain keyword cipher, also set **Shift** to **A** and
  **Step** to **0**.
- **Multiplier**: fills in the map of an **affine** cipher, and sets the step to 0. An affine cipher
  numbers the letters from A = 0, multiplies by one number and adds another. The shift comes before
  the map, so it is multiplied too: the number added is the multiplier times the shift. For
  `5x + 8`, pick **5** and set **Shift** to **M**, because M is 12 and 5 × 12 = 60, which is 8 once
  you take away two alphabets of 26. `AFFINECIPHER` becomes `IHHWVCSWFRCP`.
- **Random map** shuffles the alphabet.

**Moving shift** has one control:

- **Step**: how far the shift moves before every letter, from 0 to 25. At 0 it stays put. If the step
  isn't 0, the mark on the strip moves before the first letter.

Characters that pass through unchanged are set in the top part of the form
([section 1.3](#13-find-your-way-around-settings)). They don't move the shift on.

Try it in the **Test** panel, then choose **Save setting**.

### 5.3 Encrypt a Caesar message

1. Start a message on the Caesar setting, from **Settings** (**New message**) or **Messages**
   (**+ New message**).
2. Before the first letter, check the **Encrypt / Decrypt** switch is on **Encrypt**, and change the
   start position if you want to.
3. Type the message. The alphabet strip marks the current position, which moves unless the step is 0.

As with Enigma, the start position and the **Encrypt / Decrypt** switch lock after the first
letter. **Clear** unlocks them.

### 5.4 Decrypt a Caesar message

1. Start a new message on the sender's Caesar setting.
2. Switch to **Decrypt**, and set the same start position the sender used.
3. Type or paste the ciphertext. With **Classic Caesar**, `KHOOR` decrypts to `HELLO`. With
   **Identity**, `IGOPT` does.

---

## 6. Using a Vigenère setting

### 6.1 How it works

A Caesar cipher has one shift. A Vigenère has a row of them, spelled by a **key word**: A is 0, B is 1,
up to Z, which is 25. The word is used one letter at a time, and then starts again. With the key `LEMON`:

| Letter | H | E | L | L | O | W | O | R | L | D |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Key | L | E | M | O | N | L | E | M | O | N |
| Shift | 11 | 4 | 12 | 14 | 13 | 11 | 4 | 12 | 14 | 13 |
| Becomes | S | I | X | Z | B | H | S | D | Z | Q |

The two Ls of `HELLO` come out as X and Z, so counting the most common letter no longer works. A short
key has a weakness of its own: letters that are one key length apart share a shift, and someone who
works out the length can take each shift as a Caesar. A longer key makes that harder.

There are seven variants. The last two columns show each one's key, and what it makes of `HELLOWORLD`:

| Variant | What is different | Key | `HELLOWORLD` becomes |
| --- | --- | --- | --- |
| **Vigenère** | Adds the key to the letter, as above | `LEMON` | `SIXZBHSDZQ` |
| **Gronsfeld** | The key is a number, and each digit is a shift | `31415` | `KFPMTZPVMI` |
| **Beaufort** | Takes the letter away from the key | `LEMON` | `EABDZPQVDK` |
| **Variant Beaufort** | Takes the key away from the letter | `LEMON` | `WAZXBLKFXQ` |
| **Autokey** | After the key word, the message itself is the key | `LEMON` | `SIXZBDSCWR` |
| **Porta** | Each pair of key letters swaps the two halves of the alphabet a different way | `LEMON` | `ZTRSIEMLSW` |
| **Quagmire III** | Counts along a mixed alphabet instead of A to Z. The row shows the alphabet `KRYPTOSABCDEFGHIJLMNQUVWXZ` | `LEMON` | `OVCVXHJNVP` |

Four of them behave in a way to know about:

- **Beaufort undoes itself**, as an Enigma does: encrypt `EABDZ` with the same key and `HELLO` comes
  back. There is no direction to choose.
- **Porta undoes itself too.** A letter from A to M always becomes one from N to Z, and the other way
  round. Two key letters share each of its 13 alphabets, so the keys `LEMON` and `KFMPM` give the same
  ciphertext.
- **Quagmire III has an alphabet as well as a key.** A key letter shifts by its place in that
  alphabet, so both ends need the same one. With `KRYPTOS…` the key letter K shifts by nothing, where
  on a plain Vigenère that is A.
- **Autokey never repeats its key.** Its first five letters match the Vigenère's, and then they part,
  because the sixth letter is shifted by the H of `HELLO` and not by the L of `LEMON`.

### 6.2 Create a Vigenère setting

In **Settings**, pick the **Vigenère** card under **Cipher type**. Fill in **Name** and **Summary**,
then:

- **Variant**: one of the seven above. If your key can't be used with the one you pick, the form puts in
  an example key. Replace it with your own.
- **Key**: up to 40 characters. They are letters, or digits for a Gronsfeld. If you type something the
  variant can't use, a warning below the box names it.
- **Alphabet** and **Keyword** appear for a Quagmire III. The alphabet is the 26 letters in the order
  the cipher counts them, and it starts as the one on the Kryptos sculpture. Type your own, or type a
  **Keyword** to fill it in: the keyword's letters once each, then the rest of the alphabet. A warning
  names any letter that is missing.

Characters that pass through unchanged are set in the top part of the form
([section 1.3](#13-find-your-way-around-settings)). They don't use up a letter of the key.

Try it in the **Test** panel, then choose **Save setting**. The Test panel shows the **Encrypt /
Decrypt** switch for a Beaufort and a Porta too, where it makes no difference.

To read the first panel of the Kryptos sculpture, choose **Quagmire III**, leave the alphabet as it
is, and type the key `PALIMPSEST`. Switch the Test panel to **Decrypt** and type `EMUFPHZLRFAXYUSD`.
It reads `BETWEENSUBTLESHA`, the start of "between subtle shading and the absence of light".

### 6.3 Encrypt a Vigenère message

1. Start a message on the setting, from **Settings** (**New message**) or **Messages**
   (**+ New message**).
2. Check the **Encrypt / Decrypt** switch is on **Encrypt**. A Beaufort or Porta message has no switch.
3. Type the message. The **upcoming key** shows the key letters still to come, with the next one
   marked. On an Autokey you can watch your own message join the end of it. A Quagmire III shows its
   alphabet below the key.

A message always starts at the beginning of the key, so there is no start position to agree on. The
switch locks after the first letter. **Clear** unlocks it.

### 6.4 Decrypt a Vigenère message

1. Start a new message on the sender's setting: the same variant and the same key, and for a
   Quagmire III the same alphabet.
2. Switch to **Decrypt**, unless it is a Beaufort or a Porta.
3. Type or paste the ciphertext. With the key `LEMON`, `SIXZB` decrypts to `HELLO`.

Check an Autokey message letter by letter as you type it. Each letter you read becomes part of the key,
so one wrong letter also spoils the letter one key length later, and the one after that, to the end.

---

## 7. Managing your messages

Each message tab has these controls:

| Control | What it does |
| --- | --- |
| **Undo** (Backspace) | Removes the last letter and turns the machine back one step. |
| **Copy output** | Copies the output groups to the clipboard. |
| **Clear** | Empties the message: tape and undo history. The start positions unlock. |
| **Reset to start** | Turns the machine back to the message's start positions and marks the tape. The tape is kept, so the start positions stay locked. |
| **Pop out** | Moves the message to a window of its own. If your browser blocks the new window, the message appears under **Restore messages…** a few seconds later. |
| **×** | Closes the tab. **Undo** appears for a few seconds in case you closed it by mistake. |

**Where your messages are kept.** Messages are stored in this browser only. They are never saved on
the Conundrum server, and they don't follow you to another browser or device.

- Reloading the page, or closing and reopening the browser, brings them back.
- They belong to your account. After you sign out they stay in this browser, but nobody who signs in
  with another account sees them in Conundrum. On a computer you share, close the messages you
  don't want to leave behind.
- A set of messages that hasn't been open for 30 days is deleted.
- Undo goes back 2,000 letters, and a tape keeps its last 20,000.
- Each browser tab has its own set of messages. Duplicating a browser tab copies them, and the
  copies then change independently.
- If you had several windows open when the browser closed, **Restore messages…** lists the other
  sets so you can bring their messages into this tab or open them in a new window.

---

## 8. Troubleshooting

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Output is gibberish from the first letter | Wrong setting, wrong start position, or (Enigma) a wrong ring or plug | Check the setting's summary against the sender's, then **Clear** and set the right start positions |
| First few letters right, then gibberish | An extra or missing letter, so the machine drifted | **Undo** back to the mistake, or **Clear** and retype |
| Right for a stretch, then wrong until a point, then right again | An Enigma ring setting is off (the turnover happens at the wrong letter) | Fix the **Ring** wheels in **Settings**, then start a new message |
| A Caesar message doesn't come back when you type the ciphertext | Caesar isn't usually reciprocal | Start a new message, switch to **Decrypt**, and type it again |
| A Vigenère message doesn't come back when you type the ciphertext | Only the Beaufort undoes itself | Start a new message, switch to **Decrypt**, and type it again |
| An Autokey message goes wrong at regular intervals | One letter of the ciphertext is wrong, and it spoils a later letter each time the key comes round | **Undo** back to the first wrong letter and retype from there |
| The wheels or the **Encrypt / Decrypt** switch won't move | The message already has letters, so its start positions are locked | **Clear** the message, then set them |
| You can't change the rotors, rings or plugs on the Messages page | Those come from the setting | Edit the setting in **Settings**, then **Re-key this message** or start a new one |
| A banner says the setting was edited | Someone (or you, in another tab) saved changes | **Re-key this message** to use the new key, or **Keep my copy** |
| **Save changes** is refused | The setting was saved elsewhere since you opened it | Reload the latest version, then make your edit again |
| A setting is greyed out, "Not supported in this version" | Its cipher type isn't available in this version of the app | Nothing to fix; it stays in your account |
| "You can store at most 50 cipher settings" | The per-account limit | Delete a setting you no longer use |
| **Encode** reports an invalid input | The message contains something other than A–Z that isn't in the setting's bypass characters | Remove digits and punctuation (see 3.3), or add them to the setting's bypass characters |
| Letters on the tape stay grey, and a banner says they haven't been typed | The server didn't answer | Choose **Try again**. Nothing is lost meanwhile |
| An Enigma letter never comes out as itself | That's correct: an Enigma never encrypts a letter to itself | Nothing to fix |
| Asked to sign in again | Your session expired | Sign in. Open messages are kept in the browser and come back afterwards |
