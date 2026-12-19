import { Pipe, PipeTransform } from '@angular/core';
import { ringNumber } from '@conundrum/cipher-kit';
import { EnigmaMachineSetting, ReflectorSetting } from './enigma-setting';
import { startLetters, windowLetter } from './enigma-setting.factory';

/** The reflector as a key sheet names it. Some models have only one, which the catalog just calls "UKW". */
export function reflectorLabel({ name }: ReflectorSetting): string {
  return name === 'UKW' ? name : `UKW ${name}`;
}

/** The setting in one line, in the order of a German key sheet: reflector, wheels, rings, start, plugs. */
export function keySheet(setting: EnigmaMachineSetting): string {
  const { model, reflector, rotors, uhr, plugboard } = setting;
  const parts = [
    (model ?? 'Custom').replace('EnigmaI', 'Enigma I'),
    reflectorLabel(reflector),
    `Walzen ${rotors.map((r) => r.name).join(' ')}`,
    `Ringe ${rotors.map((r) => ringNumber(r.ringSetting)).join(' ')}`,
    `Grund ${startLetters(setting)}`,
  ];
  const ukw = { ring: reflector.ringSetting ?? 0, start: windowLetter(reflector) };
  if (ukw.ring || ukw.start !== 'A') {
    parts.push(`UKW Ring ${ringNumber(ukw.ring)} Grund ${ukw.start}`);
  }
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
