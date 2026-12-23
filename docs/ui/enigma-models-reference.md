# Enigma models — technical reference for a historically accurate simulator

Compiled 2026-12-04. Every wiring below was compared across at least two independent sources
(Crypto Museum, Wikipedia, Rijmenants, Palloks' *Universal Enigma* source, rmsk2 source, cryptii
source, Ostwald & Weierud 2016). The mechanics (signal path, stepping, settable/moving UKW, UKW‑D
conversion, Uhr algorithm) were also re-implemented independently in a scratch Python model. That
model reproduces every authentic or third-party test vector in §9.
Disagreements between sources and open questions are marked **⚠** and collected in §10.

---

## 0. Conventions used in this document (read first)

### 0.1 Rotor and reflector wiring strings
`ABCDEFGHIJKLMNOPQRSTUVWXYZ` → wiring string = the contact on the **right** (entry, spring-pin)
side maps to the contact on the **left** side, with ring setting A and position A
(Crypto Museum / Wikipedia convention). Example: Enigma I rotor I `EKMF…` means A→E, B→K, and so on.
Reflectors (UKW) are involutions with no fixed points.

### 0.2 Entry wheel (ETW) strings — different convention
Crypto Museum gives the ETW as **"which key is wired to ETW contact A, B, C…"**. So
`QWERTZUIOASDFGHJKPYXCVBNML` means key **Q** → contact A, key **W** → contact B, and so on.

* forward (keyboard → rotors): `contact = ETW.indexOf(key)`
* backward (rotors → lamp): `lamp = ETW[contact]`

Many simulators store the **inverse**, a rotor-style "key → contact" string:

| ETW | Crypto Museum form (key at contact A..Z) | Inverse form (key A..Z → contact), as in cryptii/Palloks |
|---|---|---|
| Alphabetical (I, M3, M4, Norway, Sonder) | `ABCDEFGHIJKLMNOPQRSTUVWXYZ` | `ABCDEFGHIJKLMNOPQRSTUVWXYZ` |
| Keyboard "QWERTZ" (D, K, Swiss-K, Railway, A28, G, KD) | `QWERTZUIOASDFGHJKPYXCVBNML` | `JWULCMNOHPQZYXIRADKEGVBTSF` |
| Enigma T (Tirpitz) only | `KZROUQHYAIGBLWVSTDXFPNMCJE` | `ILXRZTKGJYAMWVDUFCPQEONSHB` |

Don't mix the two forms. The test vectors in §9 pass only if the ETW is applied consistently.

### 0.3 Notch vs. turnover
Crypto Museum lists both:
* **Notch** = physical position of the notch on the ring.
* **Turnover** = the letter **visible in the window** when the next key press also advances the
  rotor to the left.

**Simulators should use the Turnover letters.** On every machine from 1927 on (K, T, A28, G31,
I, M3, M4), `turnover = notch − 8` (mod 26). On the Enigma D, whose window sits one contact
further, it is `notch − 7`. This was checked for every table below.

### 0.4 Ring setting and position math (all models)
For a rotor at window position `p` with ring setting `r` (A=0), offset `o = p − r`:
```
forward(x)  = (W[(x + o) mod 26] − o) mod 26
backward(x) = (W⁻¹[(x + o) mod 26] − o) mod 26
```
A settable reflector (D, K, Swiss‑K, Railway, T, A28, G) works the same way with its own `p`
and `r`. Only `p − r` matters cryptographically.
On every model **except Enigma D**, the turnover letters are fixed to the **alphabet ring**: they
are window letters, independent of the ring setting. On Enigma D the notch is fixed to the rotor
**body** (see §4.1).

### 0.5 Stepping algorithms
Stepping happens **before** each encipherment (key-down).

**Lever/ratchet ("Enigma stepping") with double step** — used by I, M3, M4, D, K, Swiss-K, Railway,
T and KD. With L/M/R = left/middle/right rotor:
```
if M at turnover:  step M; step L        # middle rotor "double-steps"
elif R at turnover: step M
step R                                    # always
```
On the M4, the 4th (Greek) wheel never steps. On D/K/Swiss‑K/Railway/T/KD the UKW never steps.
(Edge case verified on a real machine, from cryptii: M3, UKW B, I‑II‑III, rings AAA, start MEU,
`AAAAA` → `GDXTZ`.)

**Cog-wheel ("Zählwerk") odometer, no double step** — used by A28 and G31 (G‑111/G‑228/G‑260/G‑312):
```
r_at = R at turnover; step R
if r_at:  m_at = M at turnover; step M
          if m_at: l_at = L at turnover; step L
                   if l_at: step UKW      # the reflector is driven
```
The G vectors (§9) only pass with this odometer and with UKW stepping enabled. A lever mechanism
or a fixed UKW gives a different ciphertext.

---

## 1. Enigma I, M3, M4 (brief)

| Part | Wiring | Turnover (notch) | Used in |
|---|---|---|---|
| ETW | `ABCDEFGHIJKLMNOPQRSTUVWXYZ` | – | I, M3, M4 |
| I | `EKMFLGDQVZNTOWYHXUSPAIBRCJ` | Q (Y) | I, M3, M4 |
| II | `AJDKSIRUXBLHWTMCQGZNPYFVOE` | E (M) | I, M3, M4 |
| III | `BDFHJLCPRTXVZNYEIWGAKMUSQO` | V (D) | I, M3, M4 |
| IV | `ESOVPZJAYQUIRHXLNFTGKDCMWB` | J (R) | I, M3, M4 |
| V | `VZBRGITYUPSDNHLXAWMJQOFECK` | Z (H) | I, M3, M4 |
| VI | `JPGVOUMFYQBENHZRDKASXLICTW` | Z+M (H+U) | M3, M4 (Navy only) |
| VII | `NZJHGRCXMYSWBOUFAIVLPEKQDT` | Z+M (H+U) | M3, M4 (Navy only) |
| VIII | `FKQHTLXOCBJSPDZRAMEWNIUYGV` | Z+M (H+U) | M3, M4 (Navy only) |
| Beta (Greek, M4) | `LEYJVCNIXWPBQMDRTAKZGFUHOS` | never steps | M4 |
| Gamma (Greek, M4) | `FSOKANUERHMBTIYCWLQPZXVGJD` | never steps | M4 |
| UKW‑A | `EJMZALYXVBWFCRQUONTSPIKHGD` | – | I (pre‑war) |
| UKW‑B | `YRUHQSLDPXNGOKMIEBFZCWVJAT` | – | I, M3 |
| UKW‑C | `FVPJIAOYEDRZXWGCTKUQSBNMHL` | – | I, M3 (later war) |
| UKW‑B thin | `ENKQAUYWJICOPBLMDXZVFTHRGS` | – | M4 |
| UKW‑C thin | `RDOBJNTKVEHMLFCWZAXGYIPSUQ` | – | M4 |

Sources agreeing: Crypto Museum, Wikipedia, Rijmenants (enigmatech page), cryptii, rmsk2 and Palloks.
UKW‑A is not on Rijmenants' page; the other four agree on it.

* **Number of rotors:** I = 3 from 5. M3 = 3 from 8. M4 = 3 from 8 plus one Greek wheel (Beta/Gamma) in a 4th, non-moving slot.
* **Ring setting:** all rotors. I uses numbers 01–26 on the ring; M3/M4 use letters. They are functionally identical.
  The Greek wheel has a ring and a position but never steps.
* **Reflector:** fixed (not settable) on I/M3. On the M4 the thin UKW is fixed and the Greek wheel is hand-settable.
* **Compatibility (computed):** thin‑B + Beta at offset 0 (pos = ring) ≡ UKW‑B, and thin‑C + Gamma ≡ UKW‑C.
  This is how the M4 talks to the M3.
* **Plugboard:** I, M3 and M4 have one (normally 10 cables, reciprocal). No commercial model has one.
* **Stepping:** lever with double step (§0.5).
* Related variants (not requested, wirings in Crypto Museum): Norway Enigma ("Norenigma") and
  Sondermaschine A‑17401 S.

---

## 2. UKW‑D (Umkehrwalze D, "Dora", BP "Uncle Dick")

### 2.1 Construction
* A field-rewirable reflector. It has **24 sockets** and **12 patch cables** with plugs at both ends.
* **One pair is permanently wired** (soldered), because the two mounting/ball positions leave no room.
  The result is always a full 13-pair involution: 12 pluggable pairs plus 1 fixed pair.
* An authentic H&R technical drawing from 18 June 1940 shows "J and Y permanently connected via a
  soldered wire" (Ostwald & Weierud 2016, Fig. 3).
* There is no position or ring setting. It mounts in place of the UKW, and on the M4 a red **D**
  shows in the leftmost window.

### 2.2 Notations — German (GAF / key sheet) vs. Bletchley Park
* **German (GAF):** letters engraved on the UKW‑D core and used on key sheets. They run
  **counter-clockwise** (seen from the ETW), starting at the contact just in front of the top one.
  **J and Y are omitted.** The fixed pair is the unlabelled pair, written as **J–Y**.
* **BP:** clockwise, same starting contact, consistent with all other wheels. The fixed pair is **B–O**.
* Turing's *Treatise* uses a third scheme, numbering 1–26 from the dead-top contact.

Mapping (Ostwald & Weierud 2016 table; identical in Crypto Museum, rmsk2 `UKWD_ALPHA_CIRCUMFENCE` and Palloks `udlabels`):

| GAF | A | B | C | D | E | F | G | H | I | (J) | K | L | M | N | O | P | Q | R | S | T | U | V | W | X | (Y) | Z |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BP  | A | Z | Y | X | W | V | U | T | S | O | R | Q | P | N | M | L | K | J | I | H | G | F | E | D | B | C |

Equivalent form: for BP letters A..Z, the GAF label is `A-ZXWVUTSRQPON-MLKIHGFEDCB`, with `-` at
BP B (= GAF Y) and BP O (= GAF J).

**Building the reflector:** take the 12 GAF pairs from the key sheet, add `JY`, map each letter
through the table, then use the resulting BP involution as the UKW wiring string (§0.1).
Worked example, verified: the GAF key of 11 Mar 1945 `AV BO CT DM EZ FN GX HQ IS KR LU PW`
(+JY) gives the BP wiring `FOWULAQYSRTEZVBXGJIKDNCPHM`. In pairs that is
`AF BO CW DU EL GQ HY IS JR KT MZ NV PX`, exactly as published by Ostwald & Weierud.
It is also rmsk2's default `PERM_UKW_D`.

### 2.3 Key sheet
* Luftwaffe key sheets gained a column **"Steckerverbindungen an der Umkehrwalze"** (or just
  "an der Umkehrwalze"). It lists 12 GAF pairs, never containing J or Y.
* The entry is printed sideways because one wiring covered several days. Example: Luftwaffen‑Maschinenschlüssel
  No. 2744 (Aug/Sep 1944), as transcribed in Palloks' presets:

| Days | GAF pairs | → BP wiring (computed) |
|---|---|---|
| 1–9 | `HL KN FM EI AC BG DS OW PZ QX RU TV` | `YOLKMHJFXGDCERBVTNWQZPSIAU` |
| 10–21 | `AG IR BH CS DZ EW FK LX MP OU NT QV` | `UOXQWKMNYSFPGHBLDVJZARECIT` |
| 22–31 | `HK GL NQ SV UX TZ RW AD BF CO EP IM` | `XOHGJIDCFENWYKBSUTPRQZLAMV` |

* The same sheet served UKW‑B and UKW‑D users, with different Kenngruppen columns. This mixing
  gave BP long cribs.
* Crypto Museum says the wiring changed about every 10 days; for Mil Amt KD traffic, about every 3 weeks.

### 2.4 Users
* **Luftwaffe Enigma I:** introduced **1 January 1944** (Ostwald & Weierud, citing the BP history).
  Used only for selected nets/traffic.
* **Kriegsmarine M4 variant:** replaces the thin UKW plus the Greek wheel, for units talking to the Luftwaffe.
* **Enigma KD:** Mil Amt, from Dec 1944, Berlin–Madrid–Lisbon link; one example is in the FRA collection.
  Its FRA-recorded wiring is GAF `AQ BG CK DI EL FX HZ MW NV OT PU RS` = BP `KOTVPNLMJIAGHFBEWYXCZDQSRU`.
  This matches Crypto Museum's BP-converted table.
* Concept: ChiMaAG, mid-1920s ("Anzapfung Umkehrwalze").

---

## 3. Enigma‑Uhr (Steckeruhr, Gerät E.U.)

### 3.1 Facts
* External box clamped to the right side of an **Enigma I**. Used by the Luftwaffe from **10 July 1944**
  (de.wikipedia). Made by Konski & Krüger. Surviving serials include 148 and 1266.
* **40 positions, 00–39**, set with a central knob.
* **Exactly 10 cables**, i.e. 20 plugs. Plugs **1a…10a are red**; plugs **1b…10b are white** per
  de.wikipedia and Palloks, **⚠ black per Crypto Museum**.
* Each plug has a thick (4 mm) and a thin (3 mm) pin, so it only fits one way round.
* The 6 letters without plugs pass through unchanged.

### 3.2 Cable assignment (the "Zur Beachtung" plate in the lid)
> "Steckerverbindungen herstellen, dabei 1a und 1b gleich 1 Steckerverbindung. Reihenfolge 1a‑1b,
> 2a‑2b bis 10a‑10b einhalten und nach den Schlüsselunterlagen von links nach rechts stecken."

* Key-sheet pairs are plugged **in order, left to right**. For `AD CN ET FL GI JV KZ PU QY WX`:
  1a→A, 1b→D, 2a→C, 2b→N, … , 10a→W, 10b→X.
* **Both the pair order and the order within each pair matter.** At position **00** the Uhr is identical
  to the ordinary plugboard, so Uhr and non-Uhr users can still communicate.
* The setting is the Uhr position. It was sent spelled out at first; from 2 Nov 1944 as a 4-letter code,
  two bigrams with each digit doubled, using the tables in the lid:
  * Alphabet I (tens): A–F=0, G–M=1, N–S=2, T–Z=3
  * Alphabet II (units): ABC=0, DE=1, FGH=2, IJ=3, KLM=4, NO=5, PQR=6, ST=7, UVW=8, XYZ=9
  * Example: 28 → e.g. `NSUW`.

### 3.3 Internal wiring (de.wikipedia "Enigma‑Uhr"; identical in Palloks v2.6.2, rmsk2 and meinEnigma)
**Static disc, 40 contacts per ring.** Contact numbers are 00–39.

* **Red (a) ring:** plug *k*a uses contact `4(k−1)` (thick) and `4(k−1)+2` (thin). So 1a = 00/02, 2a = 04/06, … , 10a = 36/38.
* **White (b) ring:** the b-plug at contacts (`4j` thick, `4j+2` thin) for j = 0..9 is:

| j | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| contacts | 00/02 | 04/06 | 08/10 | 12/14 | 16/18 | 20/22 | 24/26 | 28/30 | 32/34 | 36/38 |
| b‑plug | 7b | 1b | 8b | 6b | 2b | 9b | 5b | 3b | 10b | 4b |

In code: `WHITE_AT = [7,1,8,6,2,9,5,3,10,4]`. The inverse, slot index by b‑plug 1..10, is `[1,4,7,9,6,3,0,2,5,8]`.

**Rotating scrambler disc** (connects the white ring to the red ring). `WS2RT[w]` is the red contact for white contact `w`:
```
WS2RT = [26,11,24,21, 2,31, 0,25,30,39,28,13,22,35,20,37, 6,23, 4,33,
         34,19,32, 9,18, 7,16,17,10, 3, 8, 1,38,27,36,29,14,15,12, 5]
RT2WS = [ 6,31, 4,29,18,39,16,25,30,23,28, 1,38,11,36,37,26,27,24,21,
         14, 3,12,17, 2, 7, 0,33,10,35, 8, 5,22,19,20,13,34,15,32, 9]   # inverse
```

**Algorithm at dial position p (0–39).** This is the forward direction, keyboard → ETW. The current
enters on a **thick** pin and leaves on a **thin** pin.

* Letter on plug *k*a:
  `c = (RT2WS[(4(k−1) + p) mod 40] − p) mod 40`. Then c ≡ 2 (mod 4).
  Output = the letter on b‑plug `WHITE_AT[(c−2)/4]`.
* Letter on plug *k*b:
  `s = 4·slot(kb)`, where `slot(kb)` is the j with `WHITE_AT[j] = k`.
  `c = (WS2RT[(s + p) mod 40] − p) mod 40`.
  Output = the letter on plug `((c−2)/4 + 1)`a.
* The return path (ETW → lamps) uses the **inverse** of this forward map.

Cross-check against Crypto Museum: at 00, 1a→1b (00–06) and 1b→1a (04–02); at 03, 1a→5b and 5b→4a. Both reproduce.
If you swap forward and inverse, the hut‑six test vector (§9 B1) fails, so the direction is pinned down.

**Reciprocity.** The map is an involution (behaves like a normal plugboard) only at
**00, 04, 08, … , 36** (every 4th position). The other 30 positions are non-reciprocal.
The whole Enigma stays self-reciprocal because of the reflector.

### 3.4 Full 40-position table (computed from the wiring above)
"a→" column: for plugs 1a..10a, the **number** of the b‑plug reached.
"b→" column: for plugs 1b..10b, the number of the a‑plug reached. Forward direction.

| Pos | 1a..10a → b‑plug | 1b..10b → a‑plug | recip. |
|---|---|---|---|
| 00 | 1 2 3 4 5 6 7 8 9 10 | 1 2 3 4 5 6 7 8 9 10 | yes |
| 01 | 3 4 9 8 5 7 1 10 2 6 | 8 6 1 4 2 9 3 10 5 7 | no |
| 02 | 7 6 5 10 9 8 4 1 2 3 | 10 1 2 3 4 5 6 7 8 9 | no |
| 03 | 5 9 4 10 2 6 3 7 8 1 | 6 8 10 1 4 9 5 3 2 7 | no |
| 04 | 6 5 10 9 8 4 1 2 3 7 | 7 8 9 6 2 1 10 5 4 3 | yes |
| 05 | 10 2 1 9 4 7 3 6 8 5 | 9 4 6 2 10 5 7 8 1 3 | no |
| 06 | 8 9 3 2 1 10 7 6 5 4 | 6 7 8 5 1 10 9 4 3 2 | no |
| 07 | 2 10 3 6 8 5 4 1 7 9 | 2 1 6 4 9 7 5 8 3 10 | no |
| 08 | 9 3 2 1 10 7 6 5 4 8 | 4 3 2 9 8 7 6 10 1 5 | yes |
| 09 | 6 7 2 10 4 5 8 1 9 3 | 7 10 2 6 5 3 8 4 9 1 | no |
| 10 | 2 5 6 7 3 4 8 9 10 1 | 3 2 1 8 7 6 5 9 10 4 | no |
| 11 | 3 5 8 1 9 10 7 4 2 6 | 7 2 9 4 5 10 1 6 8 3 | no |
| 12 | 5 6 7 3 4 8 9 10 1 2 | 9 10 4 5 1 2 3 6 7 8 | yes |
| 13 | 4 6 3 10 9 1 7 2 5 8 | 3 8 10 7 1 9 6 2 4 5 | no |
| 14 | 9 8 4 5 10 1 2 3 7 6 | 8 9 3 4 10 1 2 5 6 7 | no |
| 15 | 9 1 7 2 3 4 10 6 8 5 | 5 7 2 10 8 1 6 9 4 3 | no |
| 16 | 8 4 5 10 1 2 3 7 6 9 | 5 6 7 2 3 9 8 1 10 4 | yes |
| 17 | 8 5 3 2 7 4 6 9 1 10 | 1 3 4 5 9 7 2 8 10 6 | no |
| 18 | 1 10 9 3 7 6 5 4 8 2 | 4 5 6 1 2 8 7 10 9 3 | no |
| 19 | 7 4 6 5 10 3 8 1 9 2 | 8 3 2 5 1 6 4 10 7 9 | no |
| 20 | 10 9 3 7 6 5 4 8 2 1 | 10 9 3 7 6 5 4 8 2 1 | yes |
| 21 | 9 5 6 4 10 8 2 7 3 1 | 7 9 5 1 3 2 10 6 8 4 | no |
| 22 | 3 2 5 4 8 9 10 1 6 7 | 9 8 2 6 5 4 3 7 1 10 | no |
| 23 | 10 8 9 3 5 1 7 2 6 4 | 9 6 8 3 1 2 7 5 10 4 | no |
| 24 | 2 5 4 8 9 10 1 6 7 3 | 7 1 10 3 2 8 9 4 5 6 | yes |
| 25 | 9 8 10 3 1 6 4 5 7 2 | 5 7 3 9 4 8 6 1 2 10 | no |
| 26 | 6 9 10 1 2 3 7 8 4 5 | 6 10 9 2 1 7 8 3 4 5 | no |
| 27 | 1 2 5 9 7 4 6 8 10 3 | 4 9 3 6 7 5 8 1 10 2 | no |
| 28 | 9 10 1 2 3 7 8 4 5 6 | 3 4 5 8 9 10 6 7 1 2 | yes |
| 29 | 1 3 5 7 8 10 9 4 6 2 | 10 1 9 5 2 6 4 7 3 8 | no |
| 30 | 2 3 7 6 5 4 1 10 9 8 | 2 3 4 7 8 9 5 6 10 1 | no |
| 31 | 6 9 2 4 10 8 1 3 5 7 | 10 9 1 7 2 8 3 4 6 5 | no |
| 32 | 3 7 6 5 4 1 10 9 8 2 | 6 10 1 5 4 3 2 9 8 7 | yes |
| 33 | 5 9 4 1 3 2 10 8 6 7 | 6 2 7 3 8 10 9 5 1 4 | no |
| 34 | 5 4 8 9 10 7 3 2 1 6 | 5 9 10 4 3 2 1 8 7 6 | no |
| 35 | 2 6 10 3 1 7 5 9 4 8 | 3 5 4 2 10 8 9 7 1 6 | no |
| 36 | 4 8 9 10 7 3 2 1 6 5 | 8 7 6 1 10 9 5 2 3 4 | yes |
| 37 | 2 10 7 5 6 3 1 8 4 9 | 4 10 3 8 6 1 5 9 7 2 | no |
| 38 | 10 1 2 3 4 5 6 7 8 9 | 7 6 5 10 9 8 4 1 2 3 | no |
| 39 | 8 3 5 7 4 9 2 10 1 6 | 6 10 5 8 3 4 2 7 9 1 | no |

Example at 27 with `AD CN ET FL GI JV KZ PU QY WX`, forward letter map:
`A>D C>N D>F E>I F>Y G>Z I>K J>L K>V L>J N>Q P>U Q>X T>E U>A V>G W>T X>C Y>W Z>P`.

Simulator notes:
* Palloks lets more than 10 pairs be entered; pairs 11–13 then act as ordinary cables. That is not historical.
* The Uhr was also used together with UKW‑D (e.g. Luftwaffe "Red").

---

## 4. Commercial line: Enigma D, Enigma K, Swiss‑K, Railway

Shared traits:
* No plugboard.
* ETW = keyboard order `QWERTZUIOASDFGHJKPYXCVBNML`.
* 3 rotors (I–III).
* **Settable reflector:** thumbwheel, 26 positions, white-dot reference, has a ring. It **never moves**
  during encipherment.
* Lever stepping with double step.
* "Commercial wiring" (H&R drawings Ch 11 Tz 87a–c for the rotors, Ch 11 Tz 86 for the UKW):

| Part | Wiring |
|---|---|
| I | `LPGSZMHAEOQKVXRFYBUTNICJDW` |
| II | `SLVGBTFXJQOHEWIRZYAMKPCNDU` |
| III | `CJGDPSHKTURAWZXFMYNQOBVLIE` |
| UKW | `IMETCGFRAYSQBZXWLHKDVUPOJN` |

### 4.1 Enigma D (A26, 1926)
* Wiring: commercial (above). Crypto Museum sources it to Hugh Foss, *The Reciprocal Enigma*, 1927.
  Crypto Museum notes the A818 was verified as commercial wiring (A818 is an early Enigma K).
* UKW: settable to 26 positions, not driven. This was the first model with a fully settable UKW;
  earlier models had 2/4 positions or none.
* **Notch is fixed to the rotor body**, not to the letter ring. All three rotors have notch G and
  **turnover Z at ring A**. In general, **turnover window letter = ring setting − 1**
  (ring B → turnover at A).
  * So the ring setting has **no cryptographic effect**; it only relabels positions.
  * Implement as: "turns over when (p − r) mod 26 = 25", i.e. notch fixed to the wiring.
  * Palloks v2.6.2 implements this as "trivial ring setting", citing Foss 1927.
* The window is at the dead top, one contact later than on the K. Crypto Museum's wiring is already
  normalised for this.
* **⚠** cryptii (and many older sims) treat D as identical to K (turnovers Y/E/N, ring moves the notch).
  That is wrong for a real D.

### 4.2 Enigma K (A27, 1927)
* Wiring: commercial.
* Turnover **I = Y, II = E, III = N** (notches G, M, V). The notch is on the letter ring.
* UKW: settable, has a ring, does not move. ETW: QWERTZ.
* Variant wirings, for completeness:
  * **STAB (Sweden)**, Enigma D serials A327, A328, A343, A344, A345:
    I `LZGSPMHAEOQKUXRFYBVTNICJDW`, II `SLVJBTFXGQOHEWIRCYAMKPZNDU`, III `CJGDPSAKTURHWZXFMQNYOBVLIE`.
    ETW and UKW are commercial. Each rotor differs from commercial by two swapped pairs.
  * **Spanish/Italian schemes D and F** (Crypto Museum): **⚠ not usable.** Rotor I of scheme D
    (`CIAHFQUYBXNUWJLVGEMSZKPDTR`, U twice, no O) and rotor I of scheme F
    (`HFOTWPDURMCGXKLQEIVZAKBNAY`, K and A twice, no J/S) are not permutations. These are
    transcription errors on the site.
  * **Enigma KD:** K with UKW‑D (§2) and 9-notch rotors, from the FRA machine (Sweden):
    I `VEZIOJCXKYDUNTWAPLQGBHSFMR`, II `HGRBSJZETDLVPMQYCXAOKINFUW`, III `NWLHXGRBYOJSAZDVTPKFQMEUIC`.
    All three have notches ACGIMPTVY and turnovers `SUYAEHLNQ`. Lever stepping (rmsk2, Palloks).
    * **⚠** rmsk2 also lists KD rotors IV–VI. Their provenance is undocumented, and rmsk2's own
      test text says the KD wirings were not known when written.

### 4.3 Swiss‑K (Swiss Army, Air Force, Foreign Ministry; from Feb 1939)
* Rotors were rewired by the Swiss on receipt. The only known set is the **Swiss Air Force** wiring
  (Hamer/Sullivan/Weierud 1998; machine serial not stated):

| Part | Wiring | Turnover (notch) |
|---|---|---|
| ETW | `QWERTZUIOASDFGHJKPYXCVBNML` | – |
| I | `PEZUOHXSCVFMTBGLRINQJWAYDK` | Y (G) |
| II | `ZOUESYDKFWPCIQXHMVBLGNJRAT` | E (M) |
| III | `EHRVXGAOBQUSIMZFLYNWKTPDJC` | N (V) |
| UKW | `IMETCGFRAYSQBZXWLHKDVUPOJN` (commercial, unchanged) | settable, not moving |

* Army and Foreign Ministry wirings are unknown. The Swiss rewired rotors regularly.
* **⚠ Swiss Army stepping modification (1941)** — the two main sources contradict each other:
  * Crypto Museum: "the **rightmost** rotor was made stationary and the middle rotor stepped with
    every key press; leftmost rotor and UKW follow in the normal fashion".
  * Wikipedia: "the slow, **left-hand** wheel was made stationary … the second wheel stepped with
    every key stroke. The third wheel and the UKW would step in the normal fashion".
  * Both mention UKW stepping, which contradicts "the UKW does not move" for the K.
  * Air Force and Foreign Ministry machines were **not** modified.
  * Recommendation: simulate unmodified K stepping for Swiss‑K (Air Force). Treat the Army
    modification as an optional, uncertain mode.

### 4.4 Railway Enigma ("Rocket I", Deutsche Reichsbahn)
Bletchley Park first met its traffic in July 1940 and broke it in February 1941; it was still in use
in 1944. A standard Enigma K with rewired rotors and UKW. UKW settable (26 positions), **not driven**.
Friedman's "moving UKW" claim is rejected by Crypto Museum. Single notch per rotor. ETW QWERTZ.
Known serials K432–K441 and K456.

There are **two wirings in circulation**:

| Part | Physical wiring (K438 rotors, Bonhams 2023, measured by P. Hayes; UKW confirmed on K456 by D. Gross) | Turnover | BP cryptanalytic wiring (Marks 2015) — used by cryptii, rmsk2, Wikipedia, CSG | Turnover |
|---|---|---|---|---|
| I | `EVLPKUDJHTGSZFRABWYICOXNMQ` | Y (G) | `JGDQOXUSCAMIFRVTPNEWKBLZYH` | N (V) |
| II | `HXMQKGJTSCZFLBERNAWYIDOVPU` | E (M) | `NTZPSFBOKMWRCJDIVLAEYUXHGQ` | E (M) |
| III | `JHDBSKYPZNMVXURECLIGQOAWTF` | N (V) | `JVIUBHTCDYAKEQZPOSGXNRMWFL` | Y (G) |
| UKW | `DNSAJQIPGEXRWBVHFLCZYOMKUT` | – | `QYHOGNECVPUZTFDJAXWMKISRBL` | – |

* The two are **cryptographically equivalent** with adjusted ring settings and UKW position, because
  **BP's rotor "I" is physical rotor III and vice versa**.
* I confirmed this by brute force. Each BP rotor is a rotated version of its physical counterpart
  (BP I ↔ phys III, BP II ↔ phys II, BP III ↔ phys I; BP UKW = phys UKW rotated). Concrete equivalences:
  * BP order I‑II‑III, rings AAA, start AAA, UKW A ≡ physical order **III‑II‑I**, rings **GGS**, start AAA, UKW position **I**.
  * BP order III‑I‑II, rings AAA, start AAA, UKW A ≡ physical **I‑III‑II**, rings **WQQ**, start AAA, UKW **I**.
  * The ring correction depends on the slot, so it is not a fixed per-rotor constant.
* **⚠ Crypto Museum's own pages disagree.** The wiring overview page labels the BP set as
  "Rocket I … original wiring", while the Railway page (newer, 2023) calls the BP set the
  cryptanalytic recovery and the Hayes/Gross set "the correct wiring".
  * Palloks offers both ("R" = BP without correction, "R′" = authentic).
  * Wikipedia lists only the BP set.
  * For historical accuracy use the physical set. Offer the BP set if you need to match CSG/cryptii/rmsk2 outputs.

---

## 5. Abwehr / Zählwerk Enigma G (G31; predecessor A28)

Mechanics, common to A28 and all G31:
* **Cog-wheel drive**, no ratchet and **no double step** (§0.5). Rotors and UKW are coupled by pinions.
  * A coupling lever must be released to set the rotors.
  * A crank turns the stack backwards in synchrony to correct mistakes.
* **Multi-notch rotors:** I = 17, II = 15, III = 11 turnovers.
  * The notch positions are identical on all surviving machines regardless of wiring or customer.
  * A "notch" here is really a missing-tooth gap on a 52-tooth cog.
* **The UKW is settable (26 positions) and is driven** by the left rotor's turnovers.
* **4-digit counter** (Zählwerk) counts key presses.
* **ETW = QWERTZ.** No plugboard.
* 3 rotors normally. Hungarian G‑111 (Ch.15b) came with 5 (IV and V likely 9 and 7 notches).
* The message key is 4 letters (UKW + 3 rotors).
* Ring settings: simulators (Palloks, rmsk2, cryptii) treat the turnover letters as fixed to the
  letter ring, like the K. **⚠** I found no primary statement confirming this for the G. The authentic
  CSG vector uses rings AAA only.

Turnover sets (window letters) / notch sets, standard on all G:

| Rotor | Turnover | Notch | # |
|---|---|---|---|
| I | `SUVWZABCEFGIKLOPQ` | `ACDEHIJKMNOQSTWXY` | 17 |
| II | `STVYZACDFGHKMNQ` | `ABDGHIKLNOPSUVY` | 15 |
| III | `UWXAEFHKMNR` | `CEFIMNPSUVZ` | 11 |
| V (G‑111 only) | `SWZFHMQ` | `AEHNPUY` | 7 |

Wirings by machine (ETW QWERTZ in all cases):

| Machine | I | II | III | UKW |
|---|---|---|---|---|
| A28 / G31 standard (commercial; e.g. Dutch Navy G219; A‑865) | `LPGSZMHAEOQKVXRFYBUTNICJDW` | `SLVGBTFXJQOHEWIRZYAMKPCNDU` | `CJGDPSHKTURAWZXFMYNQOBVLIE` | `IMETCGFRAYSQBZXWLHKDVUPOJN` |
| **G‑312** (Abwehr; Bletchley Park Museum) | `DMTWSILRUYQNKFEJCAZBPGXOHV` | `HQZGPJTMOBLNCIFDYAWVEUSRKX` | `UQNTLSZFMREHDPXKIBVYGJCWOA` | `RULQMZJSYGOCETKWDAHNBXPVIF` (rewired) |
| **G‑260** (Abwehr, Becker, Argentina; NCM Fort Meade) | `RCSPBLKQAUMHWYTIFZVGOJNEXD` | `WCMIBVPJXAROSGNDLZKEYHUFQT` | `FVDHZELSQMAXOKYIWPGCBUJTNR` | `IMETCGFRAYSQBZXWLHKDVUPOJN` (commercial) |
| **G‑111** (Hungary, Ch.15b) | `WLRHBQUNDKJCZSEXOTMAGYFPVI` | `TFJQAZWMHLCUIXRDYGOEVBNSKP` | unknown (V = `QTPIXWVDFRMUSLJOHCANEZKYBG`) | commercial |
| **G‑228** (Abwehr "Grün", Tz 125a–c / Tz 115) | `JDZLYKXVOUCMRAGTSBIWQHPENF` | **⚠** `SKQXFDVNGMUETJBRZLAHYWIODP` (D twice, no C — typo on site) | `GRMKJBSAIXHWDQUYOEZVPNLFCT` | `RULQMZJSYGOCETKWDAHNBXPVIF` |

* G‑312 and G‑260 are identical in Crypto Museum, cryptii, Palloks and rmsk2; G‑312 also matches Hamer (Cryptologia 2000).
* **⚠** Wikipedia's "Enigma rotor details" labels the G‑312 rotor set as "IC/IIC/IIIC — Commercial Enigma A, B, 1924".
  This is a long-standing mis-attribution; Crypto Museum, Hamer and all simulators identify it as G‑312.
* **⚠** Crypto Museum's overview footnote for the G‑111 ETW says "standard wiring … (the order of the
  alphabet)", while the G page says "standard ETW for a commercial machine" (QWERTZ). cryptii and
  Palloks use QWERTZ.
* Palloks also lists a "G‑401" (Group II) set; I found no second source, so it is omitted.

---

## 6. Enigma T ("Tirpitz", 1942; for the Japanese)

* A K derivative with **lever stepping and double step**.
  * Verified: the authentic-style CSG vector (§9 A6) contains a middle-rotor double step. It decrypts
    only with lever stepping; cog stepping fails.
* No plugboard. 3 rotors chosen from **8, each with 5 notches**.
* **Settable UKW**: thumbwheel plus ring, not driven. Procedure sometimes required advancing the UKW
  by one position by hand after every 5th five-letter group.
* **Unique ETW** `KZROUQHYAIGBLWVSTDXFPNMCJE` (Crypto Museum form; inverse `ILXRZTKGJYAMWVDUFCPQEONSHB`).
* Known serials: T‑244 (Bletchley Park); rotor III of T47 was photographed.

| Rotor | Wiring | Turnover | Notch |
|---|---|---|---|
| I | `KPTYUELOCVGRFQDANJMBSWHZXI` | `WZEKQ` | EHMSY |
| II | `UPHZLWEQMTDJXCAKSOIGVBYFNR` | `WZFLR` | EHNTZ |
| III | `QUDLYRFEKONVZAXWHMGPJBSICT` | `WZEKQ` | EHMSY |
| IV | `CIWTBKXNRESPFLYDAGVHQUOJZM` | `WZFLR` | EHNTZ |
| V | `UAXGISNJBVERDYLFZWTPCKOHMQ` | `YCFKR` | GKNSZ |
| VI | `XFUZGALVHCNYSEWQTDMRBKPIOJ` | `XEIMQ` | FMQUY |
| VII | `BJVFTXPLNAYOZIKWGDQERUCHSM` | `YCFKR` | GKNSZ |
| VIII | `YMTPNZHWKODAJXELUQVGCBISFR` | `XEIMQ` | FMQUY |
| UKW | `GEKPBTAUMOCNILJDXZYFHWVQSR` | – | – |

Crypto Museum, cryptii, Palloks and rmsk2 agree character for character.

---

## 7. Quick model matrix

| Model | Rotors (choice) | ETW | Reflector | UKW settable? | UKW steps? | Stepping | Plugboard | Notches/rotor |
|---|---|---|---|---|---|---|---|---|
| I | 3 of 5 | ABC | A/B/C (+D) | no | no | lever + double step | yes | 1 |
| M3 | 3 of 8 | ABC | B/C (+D) | no | no | lever + double step | yes | 1 (VI–VIII: 2) |
| M4 | 3 of 8 + Beta/Gamma | ABC | B/C thin (+D) | Greek wheel yes | no | lever + double step | yes | 1/2 |
| D | 3 | QWERTZ | commercial | yes | no | lever + double step; notch on body | no | 1 |
| K | 3 | QWERTZ | commercial | yes | no | lever + double step | no | 1 |
| Swiss‑K | 3 | QWERTZ | commercial | yes | no (⚠ Army mod) | lever (⚠ Army mod) | no | 1 |
| Railway | 3 | QWERTZ | Railway | yes | no | lever + double step | no | 1 |
| KD | 3 (of ≥3) | QWERTZ | UKW‑D | no | no | lever + double step | no | 9 |
| A28 / G31 | 3 (G‑111: 5) | QWERTZ | commercial / rewired | yes | **yes** | cog, no double step | no | 17/15/11 (7) |
| T | 3 of 8 | T‑special | T | yes | no | lever + double step | no | 5 |

---

## 8. Signal path (all models)
```
key → [plugboard or Uhr, forward] → ETW (contact = ETW.indexOf(key))
    → R → M → L → [Greek wheel, M4] → UKW
    → [Greek] → L⁻¹ → M⁻¹ → R⁻¹ → ETW⁻¹ (lamp = ETW[contact]) → [plugboard or Uhr, inverse] → lamp
```
Step (§0.5) before the signal passes.

---

## 9. Test vectors
Provenance tiers:
* **A** — authentic wartime message, or a published reference decrypt.
* **B** — produced by an established third-party simulator and reproduced exactly by my independent model.
* **C** — generated only by my model. The mechanics are already validated by tiers A/B; use these as
  regression values, not as proof.

Slot order is always **left → right** (slow…fast). Positions and rings are letters (A = 01).

### Tier A
**A1. Enigma I** (de.wikipedia "Enigma (Maschine)" example; reproduced by rmsk2).
* UKW B; rotors I‑IV‑III; rings P Z H (16 26 08); plugs `AD CN ET FL GI JV KZ PU QY WX`; start `RTZ`.
* Ciphertext:
  `LJPQHSVDWCLYXZQFXHIUVWDJOBJNZXRCWEOTVNJCIONTFQNSXWISXKHJDAGDJVAKUKVMJAJHSZQQJHZOIAVZOWMSCKASRDNXKKSRFHCXCMPJGXYIJCCKISYYSHETXVVOVDQLZYTNJXNUWKZRXUJFXMBDIBRVMJKRHTCUJQPTEEIYNYNJBEAQJCLMUODFWMARQCFOBWN`
* Plaintext:
  `DASOBERKOMMANDODERWEHRMAQTGIBTBEKANNTXAACHENXAACHENXISTGERETTETXDURQGEBUENDELTENEINSATZDERHILFSKRAEFTEKONNTEDIEBEDROHUNGABGEWENDETUNDDIERETTUNGDERSTADTGEGENXEINSXAQTXNULLXNULLXUHRSIQERGESTELLTWERDENX`

**A2. Enigma I — Operation Barbarossa, 7 Jul 1941** (CSG / Weierud & Sullivan; Rijmenants Enigma Sim manual).
* UKW B; rotors II‑IV‑V; rings `BUL`; plugs `AV BS CG DL FU HZ IN KM OW RX`.
* Part 1: Grundstellung `WXC`, decrypt `KCH` → message key **`BLA`**.
  Ciphertext (Kenngruppe RFUGZ removed):
  `EDPUD NRGYS ZRCXN UYTPO MRMBO FKTBZ REZKM LXLVE FGUEY SIOZV EQMIK UBPMM YLKLT TDEIS MDICA GYKUA CTCDO MOHWX MUUIA UBSTS LRNBZ SZWNR FXWFY SSXJZ VIJHI DISHP RKLKA YUPAD TXQSP INQMA TLPIF SVKDA SCTAC DPBOP VHJK`
  → `AUFKLXABTEILUNGXVONXKURTINOWAXKURTINOWAXNORDWESTLXSEBEZXSEBEZXUAFFLIEGERSTRASZERIQTUNGXDUBROWKIXDUBROWKIXOPOTSCHKAXOPOTSCHKAXUMXEINSAQTDREINULLXUHRANGETRETENXANGRIFFXINFXRGTX`
* Part 2: `CRS` / `YPJ` → **`LSD`**. Ciphertext (Kenngruppe FNJAU removed):
  `SFBWD NJUSE GQOBH KRTAR EEZMW KPPRB XOHDR OEQGB BGTQV PGVKB VVGBI MHUSZ YDAJQ IROAX SSSNR EHYGG RPISE ZBOVM QIEMM ZCYSG QDGRE RVBIL EKXYQ IRGIR QNRDN VRXCY YTNJR`
  → `DREIGEHTLANGSAMABERSIQERVORWAERTSXEINSSIEBENNULLSEQSXUHRXROEMXEINSXINFRGTXDREIXAUFFLIEGERSTRASZEMITANFANGXEINSSEQSXKMXKMXOSTWXKAMENECXK`

**A3. M4 — U‑264 (Looks), Nov 1942** (M4 project; de.wikipedia; rmsk2 gives 19 Nov, Rijmenants 25 Nov as the intercept date).
* UKW B‑thin; Greek Beta; rotors II‑IV‑I.
* Rings: Beta A, II A, IV A, I V. Start: Beta V, II J, IV N, I A. Plugs `AT BL DF GJ HM NW OP QY RZ VX`.
* Ciphertext:
  `NCZWVUSXPNYMINHZXMQXSFWXWLKJAHSHNMCOCCAKUQPMKCSMHKSEINJUSBLKIOSXCKUBHMLLXCSJUSRRDVKOHULXWCCBGVLIYXEOAHXRHKKFVDREWEZLXOBAFGYUJQUKGRTVUKAMEURBVEKSUHHVOYHABCJWMAKLFKLMYFVNRIZRVVRTKOFDANJMOLBGFFLEOPRGTFLVRHOWOPBEKVWMUQFMPWPARMFHAGKXIIBG`
* Plaintext:
  `VONVONJLOOKSJHFFTTTEINSEINSDREIZWOYYQNNSNEUNINHALTXXBEIANGRIFFUNTERWASSERGEDRUECKTYWABOSXLETZTERGEGNERSTANDNULACHTDREINULUHRMARQUANTONJOTANEUNACHTSEYHSDREIYZWOZWONULGRADYACHTSMYSTOSSENACHXEKNSVIERMBFAELLTYNNNNNNOOOVIERYSICHTEINSNULL`

**A4. M4 — U‑623 (Schroeder)** (M4 project; rmsk2 test).
* UKW B‑thin; Beta; rotors II‑IV‑I.
* Rings: Beta A, II A, IV N, I V. Start: Beta M, II C, IV S, I F. Plugs `AT CL DH EP FG IO JN KQ MU RX`.
* Ciphertext:
  `TMKFNWZXFFIIYXUTIHWMDHXIFZEQVKDVMQSWBQNDYOZFTIWMJHXHYRPACZUGRREMVPANWXGTKTHNRLVHKZPGMNMVSECVCKHOINPLHHPVPXKMBHOKCCPDPEVXVVHOZZQBIYIEOUSEZNHJKWHYDAGTXDJDJKJPKCSDSUZTQCXJDVLPAMGQKKSHPHVKSVPCBUWZFIZPFUUP`
* Plaintext:
  `VVVJSCHREEDERJAUFGELEITKURSFUENFFUENFGRADNICHTSGEFUNDENYMARSCAIEREBEFOHLENESQUADRATXSTANRORTMARQUANTONJOTADREINEUNNEUNFUENFXSSSOOOVIERYSEEDREMYEINSNULYYEINSNULBEDECKTYZWOACHTMBSTEIGTYNBBELSICHTEINSSMT`

**A5. Enigma I + UKW‑D — GAF message, 11 Mar 1945, part 2** (Ostwald & Weierud, Cryptologia 2016; rmsk2 test).
* Key "D 125 plx": UKW‑D with GAF wiring `AV BO CT DM EZ FN GX HQ IS KR LU PW` (BP `FOWULAQYSRTEZVBXGJIKDNCPHM`).
* Rotors I‑II‑V; rings `PLX`; plugs `AJ CP DO FU GI MX QZ RW SV TY`.
* Indicator: Grundstellung `HUW`, decrypt `XNG` → **`REJ`** (verified).
* Ciphertext from `REJ`:
  `DKRKICUZAFMNSDCAWXVJDVZNHDMOZNNWRJCKKJQOELWIKXDUUFRCEGNOUNNQCIIZXFUTNFBTNWIGOECKCMYUCKTTYBZMDTUWCNWHOXOFXERVQWJUCVYPQACQEBMXENOQKFLWRWRLGKXZBPYWRGQVYGWJDGAQXKVCMQQJJPVSLGWFZJZHHWQGYFCQQRMVRRQQIDQQVVIWLJLBHLHHDIOFWUYJJQGXBWPZ`
* Plaintext:
  `ZWEITENSJAGDEINSATZDOPPELPKQJABOJAGDIMERWEITERTENGESQWADERUNTETBRINGBNGSRAUMXARIUNDTIEFFLIEGERBEKAEMPFUNGXJAGDVORSTOSZXALARMSTARTXPLATZBEZIEHUNGSWMISEBEGLEITSQUTZXWETTERERKUNDUNGXDRITTENSAUFKLAERUNGSEINSATZXLUFTBILDERKUNDUNG`

**A6. Enigma T** (CSG Tirpitz simulator, "apparently created with a real Tirpitz Enigma"; rmsk2 test).
* Rotors VII‑VIII‑V; rings Q R B; start C F M.
* UKW ring K, position A. This is equivalent to UKW position Q with ring A; only position − ring matters.
* `RHMBWNBZGMMNKPERUFVNYJFKYQG` ↔ `ANXROMMELXSPRUCHNUMMERXEINS`
* Includes a double step: `CHC → CID → DJE`.

**A7. Double-step edge case, real machine** (Mike Koss, via cryptii tests).
* M3, UKW B, I‑II‑III, rings AAA, start `MEU`: `AAAAA` → `GDXTZ`.

### Tier B
**B1. Enigma I + Uhr** (CSG Uhr simulator hut-six.co.uk/uhr, via rmsk2 test).
* UKW B; rotors I‑IV‑III; rings P Z H; start `RTZ`.
* **Uhr cabled `AD CN ET FL GI JV KZ PU QY WX`** (1a=A, 1b=D, … 10a=W, 10b=X); **Uhr position 27**.
* Plaintext: same as A1.
* Ciphertext:
  `UKPFHALLQCDNBFFCGHUDLQUKRBPYIYRDLWYALYKCVOSSFFXSYJBHBGHDXAWUKJADKELPTYKLGFXQAHXMMFPIOQNJSGAUFOXZGGOMJFRYHQPCCDIVYICGVYXDSHVOSUJNUUAAHOBHKFXZKKSPOZKJYJBAHRSUEBRTHACDKQGGXQSXQZBQYWAFSTPMWRUJFFBRKBJFVYY`
* At Uhr 00 the same settings reproduce A1 exactly.

**B2. Abwehr G‑312** (CSG Abwehr simulator, via rmsk2).
* Rotors III‑II‑I; rings AAA; rotor start AAA; UKW position A; G‑312 UKW.
* 65 × `A` → `GJUIYCMDGUVTTFFQPZMXKVCTZUSOBZLDZUMHQMJXWTZWMQNNUWIDYEQPGVFZETOLB`
* After the first key press the UKW has already stepped (state `B‑BBB`): all three rotors and the UKW
  start on a turnover letter.

**B3. Railway (BP wiring)** (CSG Railway simulator, via rmsk2).
* Rotors I‑II‑III; rings AAA; start AAA; UKW A.
* 106 × `A` → `ZBIJBJETELLSDIDQBYOCXEOHNGDSXNWLIFUUVDQLZSYRBTBWLWLXPGUJBHURBIKGTKDZTGTEXJXHULFKIUQNJBEQGCCRYITOMEYIRCKUJI`

**B4. cryptii test suite** (all reproduced by my model). Plaintext for all rows (letters only):
`BOOTKLARXBEIJSCHNOORJETWAZWOSIBENXNOVXSECHSNULCBMXPROVIANTBISZWONULXDEZXBENOETIGEGLAESERYNOCHVIERKLARXSTEHEMARQUBRUNOBRUNOZWOFUNFXLAGEWIEJSCHAEFERJXNNNWWWFUNFYEINSFUNFMBSTEIGENDYGUTESICHTVVVJRASCH`

| Model | Rotors L‑M‑R | Start | Rings | UKW pos/ring | Ciphertext |
|---|---|---|---|---|---|
| K (cryptii calls it "D/K"; K stepping) | III‑II‑I | A Q L | B C D | G / D | `NADDREPXCOCFQVKVTIBMZABNHQYAPPVLSYVCGQTURZFRIUHZWCFTCRGTYPGQBEPKVVALRNSMDNRPAHUKGEHPPXGIHUPHTOVPGLOGCEKLYBJARHZCFYHXHGKJFXNMGOGTIKWNFZJWJTUUKDPTZQZFHHQJYKUMYWWFEIJUNWKDMQPHZCIKWDEDAGCSFMSDZZEQPOGZ` |
| Swiss‑K | I‑III‑II | A F A | M T I | G / Y | `CPYXOEJAYSKRQNDSTLIKEHSOLEQGLWPVJAHTLTKSIAHVDGKTBCUNXNNIHFKLEDHXAFMCPXKYPMDUXAJRVSRQZLYIPDKDZRKTSEZPOIVYPPJTNUDPKKKUZOPLPVETSPBFXHNHLGVWHBZPNMOHMSBBYFHMLEBYEMBTDJOPEEUGINRTVNSHWUOFJZCNEEXOYOVCSQQM` |
| Railway (BP) | II‑III‑I | V R P | H V U | J / P | `CNCNOZBGCJTQMPWEXDTMLKPXFABYIBLBPMXBEWROKDPQKXGQOGOQJPOGXOXSONYKAYOEPKJQMSOFSEVECVJMLUBSAEGLJAADPEUWVFBBGYOPRSXRVHXLUUVZIYDNSKDLCMOMFKNCHLNHBQTVPFRFQRGDMVQFHBZSGAXLWTJYZOJVASQWGHHMRTQAEOUXGLWHUQRC` |
| T | V‑VII‑II | V Y O | H Y Y | N / A | `IPPPBCNKHDXEZBEKZHJWZAYSDJLDLQJWMEYTHEAUPQAIXPXUHQDORZUUYEPPXNUYOVSKMRDCZUOUSGXOPLFKIWIWVCXWPQXGTFQPNZAFPXFETAOBMMAEEMJCSKAXJZDVJBEUZYBCNPJINXTAPGQISCQTHHWZFKRFLDDBLQNPGYRXOBDJCBREUTEUFMXFEKWLCGQM` |
| Zählwerk A‑865 (commercial G) | II‑III‑I | G R Q | C E U | N / A | `CSSFSPFIGPNCZHLOZNBOCKYQJYRMLHULCFYAMSJXHIBGSWGIBYXGCQBMMSSVCUJKXSVVVBHROTJEPLXLQSSMBUSNEOMGEFFAPTJBUTARIWBOLSTIOWIJGXPSUSOSFUGVBSQIQQCOLIHQWRKGTGHKQKYRONECHQTIPQCIGENRVNKNAJXBZWSSJGEPIAUSPIIWJXFB` |
| G‑111 | II‑V‑I | G R Q | C E U | N / A | `RJUCCXXSUDUVZBRIVBEFBTPLUOMCXWMXOIGLQYWBISIGTDKOQOLZJTCZFIHLMQJYYQJRRZVGAHHGLLOTJCVIQWCQUJBDRPCJSXHCSPDAFDLXFQRFHPVOFEIXJXTFMGNOREBVJMBHAMGEPYLRDHLAIXHRMGYROKVPZABVXDBXUTQCGLMMTVZTVHJAPAEDWYZMTTML` |
| G‑312 | II‑III‑I | G R Q | C E U | N / A | `UTXPNHNADEFFWWBLVWBHZNSZDEOCTEYOKZMVIIAATYNODEFUYSSLWKEPQRAVNBEPUHYSPAEVHXQKYDOBQQQSDBRIIEIQXHSMMCHLSIGANNGERDGGWGAYRATNDQOEZWMBIFPSNKIHKOBBUOKEFUBFIVLKYZYVHLKWCMBMZGLDUGWNOVDCBAKZZLKRDQXFZWDMZIXT` |
| G‑260 | II‑III‑I | G R Q | C E U | N / A | `PLIREQOOVLKOEJFJDLRXHUWLBSJBZSRZULKUSOZVZXMPICDCFMQJWUNFUARHIJQLLIZGHOQSGCVARZVWGXZNTNIWJWCUZSHTFCQJFNLXYVHEQSMIJWSKPGZDYBUCKINHOHAVZLQEGUGMIVQEMNHZWULPAFQRYMPPYIRAXQXPWVDXTMFSWBDOOSLTISEJRNXUHPKQ` |

### Tier C (my model only; regression values)
All with rings `AAA`, start `AAA`, UKW position/ring A/A unless noted. Input is 26 × `A`.

| Model / setup | Output |
|---|---|
| K, I‑II‑III | `HWQIOLSOTRDXCMEFSQBMCJGLEI` |
| K, I‑II‑III, input `ENIGMAREFERENCETESTVECTOR` | `JKKONLQBCPBOKKALPUUBUDSFK` |
| D (notch fixed to body, turnover Z at ring A), I‑II‑III | `HWQIOLSOTRDXCMJGPBGWNHHKDI` (diverges from K at the first turnover) |
| D, rings BBB | `ZHWQIOLSOTRDXCMJGPBGWNHHKD` |
| Swiss‑K (Air Force), I‑II‑III | `YLYMIRTSWJYUVXYFXXMDGUNWKQ` |
| Railway BP, I‑II‑III (matches start of B3) | `ZBIJBJETELLSDIDQBYOCXEOHNG` |
| Railway physical (K438), I‑II‑III | `LFRPSDBYEHJYYDBOOXZOFLWVWL` |
| Railway equivalence, input `ENIGMAREICHSBAHNTESTNACHRICHTX`: BP I‑II‑III AAA/AAA UKW A **=** physical III‑II‑I rings GGS start AAA UKW pos I | both `XYAPQJLNPDEASIQDUVCHPETADEGTJV` |
| T, I‑II‑III | `FWRYLQCQGZRGSVNOZEPVLYXPXQ` |
| G‑312, I‑II‑III (UKW driven) | `EBTMYLCEYWKWNJBXEREEHFWZDK` |
| G‑260, I‑II‑III | `FLXGEJVNVMGSEYWQMQGXYBWEKH` |
| KD, I‑II‑III, UKW‑D = FRA wiring | `LPXCHCPMMKYCRBSJNRBHTJNSUY` |
| Enigma I, UKW‑D sheet 2744 days 1–9, I‑II‑III, no plugs | `KSOENINENXGWTYSFYXPOUJCELQ` |
| Enigma I, UKW B, I‑II‑III, Uhr cabled `AD CN ET FL GI JV KZ PU QY WX` at **00** (= plain plugboard) | `MDVFGJLPRKLPXLUSDMGILOLMJX` |
| same, Uhr **04** (reciprocal position) | `RGTFDKSHPMRWGNJODZIRIPCHKO` |
| same, Uhr **13** | `NDBJWQWXINORDGCFBIMYOBSBXG` |

---

## 10. Open issues, uncertainties and source conflicts

1. **Railway wiring:** physical (K438/K456, 2023) vs. BP-recovered sets. They are equivalent (verified),
   but Crypto Museum's overview page still calls the BP set "original". Choose one per use case (§4.4).
2. **Enigma D turnover:** notch fixed to the body, so the ring has no effect (Crypto Museum, Palloks/Foss 1927).
   cryptii models D = K. Follow Crypto Museum/Palloks.
3. **Swiss Army stepping modification:** Crypto Museum (right rotor stationary) and Wikipedia
   (left rotor stationary) contradict each other. Both imply a stepping UKW, which contradicts the K
   design. Unresolved.
4. **Uhr plug colour:** b plugs are white (de.wikipedia, Palloks) or black (Crypto Museum). This is
   cosmetic; the a = red assignment is agreed.
5. **Uhr pin direction:** "forward = enters on thick pin" is the convention of rmsk2/Palloks, and the
   hut‑six vector confirms it. I did not see a primary document stating it. The physical reasoning
   (thick upper jack = keyboard side) is consistent.
6. **Transcription errors on Crypto Museum:** G‑228 rotor II, and rotor I of the Spanish K schemes
   D and F, are not permutations. Do not ship them.
7. **G‑111:** rotors III and IV are unknown. The ETW is QWERTZ, despite one Crypto Museum footnote
   saying "alphabetical".
8. **G ring-setting semantics** (notch moves with the alphabet ring) are assumed by all simulators but
   not confirmed from a primary source. The authentic G vector uses rings AAA.
9. **KD:** only rotors I–III are documented (FRA). rmsk2's IV–VI are of unknown provenance. Whether
   KD's UKW‑D is position-settable is unclear; the simulators treat it as fixed.
10. **Wikipedia "Enigma rotor details"** labels the G‑312 rotors as "Commercial Enigma A, B (1924)".
    That is a mis-attribution.
11. **UKW‑D introduction date:** 1 Jan 1944 (Ostwald & Weierud, from the BP history). Rijmenants says
    "final days of the war"; the earlier date is better sourced.
12. **Enigma T UKW** in the A6 vector is given as ring K / position A (rmsk2's encoding of the CSG
    settings). The original CSG key format was not seen directly.

---

## 11. Sources
* Crypto Museum — Enigma wiring overview: https://www.cryptomuseum.com/crypto/enigma/wiring.htm
* Crypto Museum — UKW‑D: https://www.cryptomuseum.com/crypto/enigma/ukwd/index.htm
* Crypto Museum — Enigma Uhr: https://www.cryptomuseum.com/crypto/enigma/uhr/index.htm
* Crypto Museum — Enigma D: https://www.cryptomuseum.com/crypto/enigma/d/index.htm
* Crypto Museum — Enigma K (incl. Spanish/Italian, KD notes): https://www.cryptomuseum.com/crypto/enigma/k/index.htm
* Crypto Museum — Swiss‑K: https://www.cryptomuseum.com/crypto/enigma/k/swiss.htm
* Crypto Museum — Railway Enigma: https://www.cryptomuseum.com/crypto/enigma/k/railway.htm
* Crypto Museum — Enigma G31: https://www.cryptomuseum.com/crypto/enigma/g/index.htm
* Crypto Museum — Enigma T: https://www.cryptomuseum.com/crypto/enigma/t/index.htm
* Wikipedia — Enigma rotor details: https://en.wikipedia.org/wiki/Enigma_rotor_details
* Wikipedia (de) — Enigma‑Uhr (Uhr contact table): https://de.wikipedia.org/wiki/Enigma-Uhr
* D. Rijmenants — Enigma technical details: https://www.ciphermachinesandcryptology.com/en/enigmatech.htm
* D. Rijmenants — Enigma Sim manual (Barbarossa and U‑264 messages): https://www.ciphermachinesandcryptology.com/files/Enigma%20Sim%20Manual.pdf
* O. Ostwald & F. Weierud, "History and Modern Cryptanalysis of Enigma's Pluggable Reflector", Cryptologia 2016: https://cryptocellar.org/pubs/hmce-ukwd.pdf
* P. Marks, "Enigma Wiring Data: Interpreting Allied Conventions from WWII", Cryptologia 39(1), 2015, doi:10.1080/01611194.2015.1028685 (cited via Crypto Museum; not read directly)
* D. Palloks, Universal Enigma v2.6.2 (JS source; models, Uhr, UKW‑D presets): https://people.physik.hu-berlin.de/~palloks/js/enigma/enigma-u_v262_en.html and changelog https://people.physik.hu-berlin.de/~palloks/js/enigma/changelog.html
* M. Grap, rmsk2 (C++ simulator; `enigma_uhr.cpp`, `enigma_sim.cpp`, `enigrotorset.py`, `enigma_test.cpp`, `rmsk_globals.h/.cpp`): https://github.com/rmsk2/rmsk2
* cryptii (`src/Encoder/Enigma.js`, `test/Encoder/Enigma.js`): https://github.com/cryptii/cryptii
* meinEnigma firmware (Uhr table): https://github.com/lpaseen/meinEnigma
* CSG simulators referenced by rmsk2 test vectors (not fetched directly): http://www.hut-six.co.uk/uhr/ , http://cryptocellar.org/simula/abwehr/ , http://cryptocellar.org/simula/tirpitz/ , http://cryptocellar.org/simula/enigma/
* S. Milner‑Barry, "BP's Notes on the Enigma Uhr" (1944), cited by de.wikipedia: http://cryptocellar.org/enigma/BPEnigmaUhr.pdf (not fetched)
