/**
 * What every cipher setting has, whatever its type. Mirrors the server's `CipherSettingDto`
 * (conundrum-ui-angular.Server/Models); JSON is camelCase. Each cipher remote extends it with its type's own fields,
 * which the rest of the app passes along without reading them.
 */
export interface CipherSettingBase {
  /** Mongo ObjectId hex string (absent until persisted). */
  id?: string;
  /** Says which type of setting this is, e.g. which fields it has and which plug-in can edit it. */
  type: string;
  name: string;
  summary?: string;
  /** The date it was last used, as `yyyy-MM-dd`. */
  date: string;
  /**
   * Edit count, starting at 1. Send back the one you loaded: saving a stale
   * revision answers 409. Omit to overwrite whatever is stored.
   */
  revision?: number;
  /** Characters that pass through a machine as they are, as one string (e.g. " -"). */
  bypassCharacters?: string;
}

/** A cipher setting that has been persisted and therefore has an id. */
export type PersistedCipher = CipherSettingBase & { id: string };
