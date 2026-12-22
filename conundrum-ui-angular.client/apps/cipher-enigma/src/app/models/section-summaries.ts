import { ringNumber } from '@conundrum/cipher-kit';
import { EnigmaCatalog, EnigmaModel, UhrReference, UkwDReference, hasRewirableReflector } from './enigma-catalog';
import { EnigmaMachineSetting, UhrSetting } from './enigma-setting';
import { defaultReflector, windowLetter } from './enigma-setting.factory';
import { groupModels } from './model-info';
import { QWERTZ, plugged } from './plug-pairs';

/*
 * What the closed sections of the form say is inside them (D-10): the default in plain words, or whatever has been
 * set, so that nothing changes out of sight.
 */

export interface SectionSummary {
  text: string;
  /** Whether the text names something that isn't the default. */
  changed: boolean;
}

export interface CheckedSectionSummary extends SectionSummary {
  /** How much is wrong inside, such as "1 problem", or empty. The section opens itself while it is set. */
  problem: string;
}

const SOCKETS = QWERTZ.join('').length;

function counted(count: number, one: string): string {
  return `${count} ${one}${count === 1 ? '' : 's'}`;
}

/** "Change model": how many there are to choose from. */
export function modelsSummary(models: readonly EnigmaModel[]): string {
  return `${counted(models.length, 'model')} in ${counted(groupModels(models).length, 'group')}`;
}

/** "Plugboard board": the cables on it. */
export function boardSummary(pairs: readonly string[]): SectionSummary {
  const cables = plugged(pairs).length;
  return cables
    ? { text: `${counted(cables, 'cable')} plugged`, changed: true }
    : { text: `${SOCKETS} sockets to click`, changed: false };
}

/**
 * "Rings and reflector": the rings as a key sheet numbers them, and the reflector, with its own ring and start where
 * the model lets them be set. A new setting has every ring at 01 and the model's default reflector, at A.
 */
export function ringsSummary(setting: EnigmaMachineSetting, model: EnigmaModel | undefined): SectionSummary {
  const { rotors, reflector } = setting;
  const settable = !!model?.reflectorSettable;
  const ring = reflector.ringSetting ?? 0;
  const start = windowLetter(reflector);
  return {
    text:
      `Rings ${rotors.map((r) => ringNumber(r.ringSetting)).join(' ')} · Reflector ${reflector.name}` +
      (settable ? `, ring ${ringNumber(ring)}, start ${start}` : ''),
    changed:
      rotors.some((r) => r.ringSetting !== 0) ||
      (!!model && reflector.name !== defaultReflector(model).name) ||
      (settable && (ring !== 0 || start !== 'A')),
  };
}

/** "Uhr and UKW-D": which of the two is in use, and how many of them the form has a warning for. */
export function extrasSummary(setting: EnigmaMachineSetting, model: EnigmaModel | undefined, catalog: EnigmaCatalog): CheckedSectionSummary {
  const rewirable = hasRewirableReflector(setting, model);
  const inUse = [...(setting.uhr ? [`Uhr at ${setting.uhr.position}`] : []), ...(rewirable ? ['UKW-D wired'] : [])];
  const problems = [
    uhrMiscabled(setting.uhr, setting.plugboard.length, catalog.uhr),
    rewirable && ukwDIncomplete(setting.reflector.pairs ?? [], catalog.ukwD),
  ].filter(Boolean).length;
  return { text: inUse.join(' · ') || 'Off', changed: inUse.length > 0, problem: problems ? counted(problems, 'problem') : '' };
}

/** Whether an Uhr is attached to a plugboard with the wrong number of cables. It takes all of its own, no fewer. */
export function uhrMiscabled(uhr: UhrSetting | null | undefined, cables: number, reference: UhrReference): boolean {
  return !!uhr && cables !== reference.cables;
}

/**
 * Whether the UKW-D still has sockets without a cable. It only counts the cables that the board can draw: the server
 * says what is wrong with a pair.
 */
export function ukwDIncomplete(pairs: readonly string[], { pairCount, fixedPair }: UkwDReference): boolean {
  const cables = plugged(pairs).filter(({ pair }) => ![...fixedPair].some((letter) => pair.includes(letter)));
  return pairs.length !== pairCount || cables.length !== pairCount;
}
