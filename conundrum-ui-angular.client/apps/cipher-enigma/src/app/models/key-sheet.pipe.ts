import { Pipe, PipeTransform } from '@angular/core';
import { ringNumber } from '@conundrum/cipher-kit';
import { EnigmaMachineSetting } from './enigma-setting';
import { startLetters } from './enigma-setting.factory';

/** The setting in one line, in the order of a German key sheet: reflector, wheels, rings, start, plugs. */
export function keySheet(setting: EnigmaMachineSetting): string {
  const { model, reflector, rotors, uhr, plugboard } = setting;
  const parts = [
    (model ?? 'Custom').replace('EnigmaI', 'Enigma I'),
    `UKW ${reflector.name}`,
    `Walzen ${rotors.map((r) => r.name).join(' ')}`,
    `Ringe ${rotors.map((r) => ringNumber(r.ringSetting)).join(' ')}`,
    `Grund ${startLetters(setting)}`,
  ];
  if (plugboard?.length) {
    parts.push(`Stecker ${plugboard.join(' ')}`);
  }
  if (uhr) {
    parts.push(`Uhr ${String(uhr.position).padStart(2, '0')}`);
  }
  if (reflector.pairs?.length) {
    parts.push(`UKW-D ${reflector.pairs.join(' ')}`);
  }
  return parts.join(' · ');
}

@Pipe({ name: 'keySheet' })
export class KeySheetPipe implements PipeTransform {
  transform(setting: EnigmaMachineSetting): string {
    return keySheet(setting);
  }
}
