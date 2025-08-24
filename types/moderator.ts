// types/moderator.ts
// -----------------------------------------------------------------------------
// Public types for moderators collection (moderators/{uid}).
// UI code handles Date objects; server writes serverTimestamp() which should be
// converted to Date on read if needed.
// -----------------------------------------------------------------------------

/** Role levels for staff who perform moderation. */
export type ModeratorRole = "admin" | "moderator" | "pending";

/** Document shape stored under moderators/{uid}. */
export interface ModeratorDoc {
  // -- Identity (doc id mirrors Firebase Auth uid)
  uid: string;
  email: string;

  // -- Authorization
  role: ModeratorRole; // "pending" by default
  active: boolean; // must be true to perform moderation actions

  // -- Optional profile fields for display
  displayName?: string | null;
  photoURL?: string | null;

  // -- Audit / lifecycle
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date | null;

  // -- Optional operational metadata
  note?: string | null;
  scopes?: {
    /** Restrict what quests a moderator can review (future use). */
    questIds?: string[];
  };
}

/** Factory for creating a brand-new moderator doc on first sign-in. */
export const newModerator = (p: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
}): ModeratorDoc => {
  const now = new Date();
  return {
    uid: p.uid,
    email: p.email,
    role: "pending",
    active: false,
    displayName: p.displayName ?? null,
    photoURL: p.photoURL ?? null,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
    note: null,
    scopes: {},
  };
};

/** Tiny helper to normalize Firestore Timestamp/number/string → Date. */
export const toDate = (v: any): Date =>
  v instanceof Date ? v : v?.toDate ? v.toDate() : new Date(v);

/** Parse raw Firestore data into the UI-friendly ModeratorDoc. */
export const parseModerator = (raw: any): ModeratorDoc => ({
  uid: raw.uid,
  email: raw.email,
  role: raw.role,
  active: !!raw.active,
  displayName: raw.displayName ?? null,
  photoURL: raw.photoURL ?? null,
  createdAt: toDate(raw.createdAt),
  updatedAt: toDate(raw.updatedAt),
  lastLoginAt: raw.lastLoginAt ? toDate(raw.lastLoginAt) : null,
  note: raw.note ?? null,
  scopes: raw.scopes ?? {},
});
