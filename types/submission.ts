// Canonical types aligned with Firestore schema.

export type SubmissionStatus = "pending" | "approved" | "rejected";

/** Firestore document shape (without the doc id) */
export interface TaskSubmission {
  userId: string;
  questId: string;
  taskId: string;
  imageUrl: string;
  points: number;
  status: SubmissionStatus;
  timestamps: {
    submittedAt: Date; // Firestore Timestamp → Date at runtime
    approvedAt: Date | null; // null until approved
    rejectedAt: Date | null; // null until rejected
  };
}

/** UI-friendly row shape (doc id + flat createdAt for sorting/display) */
export interface TaskSubmissionRow extends TaskSubmission {
  id: string; // Firestore doc id
  createdAt: Date; // alias of timestamps.submittedAt
}

/** Helper: normalize Firestore Timestamp/Date/string/number → Date */
export const toDate = (v: any): Date =>
  v instanceof Date ? v : v?.toDate ? v.toDate() : new Date(v ?? Date.now());

/** Parse raw Firestore data into TaskSubmissionRow */
export const parseSubmissionRow = (
  id: string,
  raw: any,
): TaskSubmissionRow => ({
  id,
  userId: raw.userId ?? "",
  questId: raw.questId ?? "",
  taskId: raw.taskId ?? "",
  imageUrl: raw.imageUrl ?? "",
  points: Number(raw.points ?? 0),
  status: (raw.status as SubmissionStatus) ?? "pending",
  timestamps: {
    submittedAt: toDate(raw.timestamps?.submittedAt),
    approvedAt: raw.timestamps?.approvedAt
      ? toDate(raw.timestamps.approvedAt)
      : null,
    rejectedAt: raw.timestamps?.rejectedAt
      ? toDate(raw.timestamps.rejectedAt)
      : null,
  },
  createdAt: toDate(raw.timestamps?.submittedAt),
});

/** Moderation API payload (unchanged) */
export interface ModerationRequest {
  submissionId: string;
  decision: "approve" | "reject";
  points?: number;
  note?: string;
}
