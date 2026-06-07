/**
 * A cipher setting assigned by one user to a recipient for a time window.
 *
 * Backing store: a dedicated "Assignments" Mongo collection (decoupled from the
 * reusable "Ciphers" config), so a single CipherSetting can be shared with many
 * recipients over different windows. See the Conundrum architecture decision
 * (2026-06-03).
 */
export interface CipherAssignment {
  /** Mongo ObjectId hex string (absent until persisted). */
  id?: string;
  /** Owner / author of the assignment. */
  ownerUserId: string;
  /** Recipient who may use the assigned settings. */
  recipientUserId: string;
  /** References a document in the "Ciphers" collection. */
  cipherSettingId: string;
  /** ISO date-time string, inclusive. */
  validFrom: string;
  /** ISO date-time string, exclusive. */
  validTo: string;
}

/** Query for the assignments active for a recipient at a given instant. */
export interface ActiveAssignmentQuery {
  recipientUserId: string;
  /** ISO date-time string; defaults to "now" on the server when omitted. */
  at?: string;
}
