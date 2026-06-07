import { createStore } from '@ngneat/elf';
import {
  withEntities,
  selectAllEntities,
  setEntities,
  addEntities,
  updateEntities,
  deleteEntities,
} from '@ngneat/elf-entities';
import { EnigmaMachineSetting } from '../models/enigma.models';

/** A cipher setting that has been persisted and therefore has an id. */
export type PersistedCipher = EnigmaMachineSetting & { id: string };

/**
 * Elf store of cipher settings, keyed by the Mongo `id`. Shared so the
 * encrypt/decrypt and settings-config remotes read/write the same list.
 */
export const ciphersStore = createStore(
  { name: 'ciphers' },
  withEntities<PersistedCipher, 'id'>({ idKey: 'id' }),
);

export const ciphers$ = ciphersStore.pipe(selectAllEntities());

export function setCiphers(ciphers: PersistedCipher[]): void {
  ciphersStore.update(setEntities(ciphers));
}

export function addCipher(cipher: PersistedCipher): void {
  ciphersStore.update(addEntities(cipher));
}

export function updateCipher(
  id: string,
  cipher: Partial<PersistedCipher>,
): void {
  ciphersStore.update(updateEntities(id, cipher));
}

export function deleteCipher(id: string): void {
  ciphersStore.update(deleteEntities(id));
}
