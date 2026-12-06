# Conundrum user guide (mock)

Status: **draft, 2026-12-05.** This guide describes the **planned** Enigma UI in
[`enigma-ui-mockup.html`](enigma-ui-mockup.html) (see [enigma-ui-plan.md](enigma-ui-plan.md)), not
the UI that ships today. Button and field names match the mockup; open it in a browser to try each
step. Where today's app behaves differently, a **Today** note says so.

The worked examples use a real wartime key: the Army message of 7 July 1941 ("Barbarossa", reference
**A2** in [enigma-models-reference.md](enigma-models-reference.md)). Their output is only correct
once the historically accurate engine (plan phase 1) is in place.

**Contents**

1. [Initial sign-up and setup](#1-initial-sign-up-and-setup)
2. [Modifying a cipher setting](#2-modifying-a-cipher-setting)
3. [Encrypting a message](#3-encrypting-a-message)
4. [Decrypting a message](#4-decrypting-a-message)
5. [Troubleshooting](#5-troubleshooting)

## Getting around

Conundrum has two pages, both in the top bar:

| Page | What it is for |
| --- | --- |
| **Encrypt / Decrypt** | The machine. You type on it, the lamps light, and the tape records what goes in and out. |
| **Settings Config** | The key sheet. Choose the machine model, rotors, rings, start positions and plugboard, then save them as a named **cipher setting**. |

The top bar also shows **Active channel** (the machine tab you are typing on) and **Sign out**.

An Enigma is **reciprocal**: the same setting, started from the same rotor positions, turns
plaintext into ciphertext and ciphertext back into plaintext. So encrypting and decrypting are
the same action. The only thing that matters is that both ends start from the same key.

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
4. You return to Conundrum on the **Encrypt / Decrypt** page.

You stay signed in in that browser until you choose **Sign out** or the session expires.

### 1.2 What happens on your first visit

Your account is created automatically on your first request:

- Two **starter settings** are copied into your account: **One rotor preset** and **Three rotor
  preset**. They are yours to use, edit or delete; changing them never affects anyone else.
- Your settings are **private**. Nobody else can see or use them, and you can't see theirs.
- You can store up to **50** cipher settings.

### 1.3 Create your first cipher setting

We'll enter the 1941 key sheet. Go to **Settings Config**.

**Model.** Pick **Enigma I** (Army and Air Force). The card lists what the model has: three rotors
chosen from I–V, reflector A, B or C, and a plugboard.

**Wheels** (Walzenlage · Ringstellung · Grundstellung):

1. Drag **II**, **IV** and **V** from the **Rotor box** into the left, middle and right slots. You can
   also click a slot, then click a rotor. A rotor already in use is greyed out in the box.
2. Choose reflector **B**.
3. Set each rotor's **Ring** wheel: **02, 21, 12**. The **A–Z / 01–26** toggle switches the
   display, so this is the same as **B, U, L**.
4. Set each rotor's **Start** wheel: **B, L, A**. These are the letters that show in the machine's
   windows before the first key press.

To turn a wheel, scroll on it, drag it, use ▲/▼, press ↑/↓, or type a letter to jump straight to it.

**Plugboard** (Steckerbrett): connect **AV BS CG DL FU HZ IN KM OW RX**.

- Click one socket, then another, to plug a cable between them. Click a plugged socket to unplug it.
- Or type the pairs into **Plugboard pairs**: `AV BS CG DL FU HZ IN KM OW RX`. The field and the
  cables stay in sync either way.
- **Random 10** plugs ten random cables, **Clear** removes them all, and the counter shows how many
  are in use (10 is usual; 13 is the maximum).

**Save it:**

1. **Name**: `Barbarossa 1941`.
2. **Summary**: `Army key, 7 Jul 1941. II-IV-V, UKW B`.
3. Choose **Save setting**. `Saved “Barbarossa 1941”.` appears, and the setting is added to
   **Saved settings**.

The panel beside the form shows a live key-sheet summary, so you can check everything at a glance
before saving.

> **Today:** Settings Config edits only **Name**, **Summary**, **Starting positions** and
> **Plugboard pairs**. The rotors are always I-II-III with reflector B.

---

## 2. Modifying a cipher setting

### 2.1 Edit a saved setting

1. Go to **Settings Config**.
2. In **Saved settings**, choose **Edit** on the setting. Its values load into the configurator.
3. Change what you need (model, wheels, rings, start, plugboard, name or summary).
4. Choose **Save changes**, or **Cancel** to throw your edits away.

**Example.** The next day's key sheet keeps the rotors but rewires the plugboard. Edit
**Barbarossa 1941**, choose **Clear** on the plugboard, enter the new pairs, then **Save changes**.

> **Changing a setting changes the cipher.** Messages encrypted with the old version won't decrypt
> with the new one. To keep both, rename the edited copy and save it as a new setting (below)
> instead of overwriting.

### 2.2 Save a copy instead of overwriting

Editing works on a draft. To keep the original, change the **Name** before saving, or open the
draft straight on the machine with **▶ Open channel from draft** to try it without saving at all.

### 2.3 What happens to channels already using the setting

Each open machine tab (a **channel**) keeps its own frozen copy of the key it was opened with, so
an edit never changes a message halfway through. Instead, the channel shows a banner:

> “Barbarossa 1941” was edited (rev 4 → 5). **Re-key this channel** · **Keep my copy**

- **Re-key this channel** loads the new version, resets the rotors to its start positions, and
  marks the tape so you can see where the key changed.
- **Keep my copy** carries on with the old key and hides the banner until the next edit.

This works across browser tabs and windows too: an edit made in one tab flags channels in the others.

### 2.4 Delete a setting

Choose **Delete** on the setting in **Saved settings**. Open channels keep their copy and show:

> “Barbarossa 1941” was deleted. This channel keeps its copy. **Save as new setting**

### 2.5 If someone else changed it first

If the same setting was saved from another tab or device since you started editing, **Save
changes** is refused rather than silently overwriting the other change. Reload the setting, then
make your edit again.

---

## 3. Encrypting a message

### 3.1 Open a channel

A **channel** is one machine on the **Encrypt / Decrypt** page, keyed from one setting. You can have
several open as tabs. Each has its own rotor positions, tape and undo history.

- From **Settings Config**: choose **▶ Open channel** on a saved setting.
- From **Encrypt / Decrypt**: choose **+ New** and pick the setting.

Open **Barbarossa 1941**. The rotor windows show the start positions, **B L A**. The strip under the
lampboard shows the plugboard (`AV BS CG DL FU HZ IN KM OW RX`) with a link back to Settings Config.

### 3.2 Prepare the message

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

### 3.3 Type it (Keyboard mode)

1. Make sure **Keyboard** mode is on, and choose **↺ Reset to start** so the windows read **B L A**.
2. Type the message, either on your own keyboard or by clicking the keys on screen.
   - The right rotor steps **before** each letter is encoded, and the lit lamp is the ciphertext
     letter.
   - The event line notes **Turnover** when a rotor carries the next one, and **Double step!** when
     the middle rotor steps twice in a row.
   - The **Tape** records input and output in 5-letter groups. Letters waiting for the server show
     greyed out for a moment.
   - The **Signal path** panel traces the last letter: forward path in amber, return in cyan.
3. Made a mistake? **Undo** (or Backspace) removes the last letter **and** turns the rotors back.
4. **Copy output** copies the ciphertext groups to the clipboard.

Starting from **BLA**, `AUFKL XABTE ILUNG` comes out as:

```
EDPUD NRGYS ZRCXN
```

> Typing extra letters moves the rotors on. If you lose track, use **↺ Reset to start** and type the
> whole message again.

### 3.4 Paste a whole message instead

Switch to **Paste message** mode, paste the text into **Message**, and choose **Encode**. The result
appears below. Paste mode always starts from the setting's start positions.

> **Today:** this is the only mode. Choose the setting, paste the text into **Message**, and press
> **Encode**. Lower case is fine, but the message must be letters only: a space or any other
> character is rejected with an error. Remove the spaces from 5-letter groups before pasting.

### 3.5 Optional: the wartime message-key procedure

Real operators didn't send every message from the key sheet's start position. For each message
they picked a fresh **message key** and sent it, enciphered, in the header. The **Message key**
panel guides you through it. Choose **Sending**:

1. **Set the Grundstellung.** Enter a base position, or use 🎲 for the operator's choice, and choose
   **Set rotors**. Example: `WXC`.
2. **Choose a message key and type it.** Enter three letters (or 🎲), then **Type it**. The machine
   encrypts it into the **indicator**. Example: message key `BLA` → indicator `KCH`.
3. **Set rotors to BLA.** The windows now show the message key.
4. Type the message as in 3.3.

The panel then shows the **transmit header**: the Grundstellung in clear, then the indicator, then
the ciphertext groups from the tape:

```
WXC KCH   EDPUD NRGYS ZRCXN …
```

---

## 4. Decrypting a message

Decrypting is the same as encrypting: same setting, same start positions, then type the
**ciphertext**. The lamps show the plaintext.

### 4.1 Decrypt a message sent from the start position

1. Open a channel on the sender's setting (**Barbarossa 1941**).
2. Choose **↺ Reset to start**. The windows read **B L A**.
3. Type or paste the ciphertext: `EDPUD NRGYS ZRCXN`. The spaces between groups are skipped, and
   lower case is fine.
4. The output reads `AUFKL XABTE ILUNG`, which is `AUFKL X ABTEILUNG`: *Aufkl. Abteilung*.

### 4.2 Decrypt a message that used a message key

Here is the real intercepted header and the first groups from 7 July 1941:

```
WXC KCH   EDPUD NRGYS ZRCXN UYTPO MRMBO …
```

In the **Message key** panel, choose **Receiving**:

1. **Set the Grundstellung** from the header: `WXC`, then **Set rotors**.
2. **Type the received indicator**: `KCH`, then **Type it**. The panel reveals the message key, `BLA`.
3. **Set rotors to BLA.**
4. Type the ciphertext groups. The tape reads:

```
AUFKL XABTE ILUNG XVONX KURTI NOWAX KURTI NOWAX NORDW ESTLX …
```

That is "Aufkl. Abteilung von Kurtinowa, Kurtinowa nordwestl. …" (reconnaissance battalion from
Kurtinowa, north-west of …).

### 4.3 Decrypt a pasted message

In **Paste message** mode, paste the ciphertext into **Message** and choose **Encode**. It's the
same button, because the machine is reciprocal. Paste mode uses the setting's start positions, so
for a message-key message, first save a copy of the setting with **Start** set to the message key.

---

## 5. Troubleshooting

| What you see | Likely cause | Fix |
| --- | --- | --- |
| Output is gibberish from the first letter | Wrong setting, wrong start position, or a wrong ring or plug | Check the key-sheet summary against the sender's, then **↺ Reset to start** |
| First few letters right, then gibberish | An extra or missing letter, so the rotors drifted | **Undo** back to the mistake, or reset and retype |
| Right for a stretch, then wrong until a point, then right again | A ring setting is off (the turnover happens at the wrong letter) | Check the **Ring** wheels |
| A banner says the setting was edited | Someone (or you, in another tab) saved changes | **Re-key this channel** to use the new key, or **Keep my copy** |
| "You can store at most 50 cipher settings" | The per-account limit | Delete a setting you no longer use |
| **Encode** reports an invalid input | The message contains something other than A–Z (today, even spaces) | Remove spaces, digits and punctuation; see 3.2 |
| A letter never comes out as itself | That's correct: an Enigma never encrypts a letter to itself | Nothing to fix |
| Asked to sign in again | Your session expired | Sign in. Open channels are kept in the browser and come back afterwards |

**Your channels are stored in this browser.** Reloading the page, or closing and reopening the
browser, brings them back. Each browser tab has its own set of channels; duplicating a tab copies
them, and the copies then change independently. **⧉ Duplicate** copies a channel within the page
(a second operator on the same net), and **↗ Pop out** moves it to its own window.
