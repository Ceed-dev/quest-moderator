/**
 * POST /api/submissions/:submissionId/moderations
 *
 * Purpose:
 *   Apply a moderation decision (approve/reject) to a submission and,
 *   on approval, increment the user's points in users/{userId}.
 *
 * Auth:
 *   - AuthN: Firebase ID token (Authorization: Bearer <idToken>)
 *   - AuthZ: moderators/{uid} must exist with { active: true, role in {'admin','moderator'} }
 *
 * Storage model:
 *   - Update taskSubmissions/{id} minimal fields:
 *       status: "approved" | "rejected"
 *       moderatedBy: <uid>
 *       timestamps.approvedAt | timestamps.rejectedAt: serverTimestamp()
 *       note (only if provided)
 *   - If decision === "approve":
 *       users/{userId}.points += awardedPoints
 *       (awardedPoints is resolved server-side from quests/{questId}.tasks[].points or fallback)
 *
 * Status lifecycle:
 *   - Only allow transition from "pending" → "approved" | "rejected"
 */

import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase-admin";

// ---------- Types ----------
type Decision = "approve" | "reject";
type SubmissionStatus = "pending" | "approved" | "rejected";

type ModeratorDoc = {
  role?: "admin" | "moderator" | string;
  active?: boolean;
};

type QuestTask = {
  id: string;
  points?: number;
  reward?: { points?: number };
};
type QuestDoc = { tasks?: QuestTask[] };

// ---------- Helpers ----------
async function parseBody(
  req: NextRequest,
): Promise<{ decision: Decision; note?: string }> {
  const json = (await req.json().catch(() => ({}))) as any;

  const decision = String(json?.decision || "").toLowerCase();
  if (decision !== "approve" && decision !== "reject") {
    throw new HttpError(400, "Invalid decision");
  }

  const rawNote = typeof json?.note === "string" ? json.note : undefined;
  const note = rawNote?.trim();

  if (decision === "reject" && !note) {
    throw new HttpError(400, "Note is required for rejection");
  }

  return { decision: decision as Decision, note };
}

async function assertModerator(uid: string): Promise<void> {
  const ref = adminDb.collection("moderators").doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(403, "Forbidden");
  const mod = (snap.data() || {}) as ModeratorDoc;
  const okRole = mod.role === "admin" || mod.role === "moderator";
  if (!mod.active || !okRole) throw new HttpError(403, "Forbidden");
}

/**
 * Resolve awarded points on the server:
 *   - Prefer quests/{questId}.tasks[].reward.points or .points
 *   - Fallback to submission.points (if defined)
 *   - Always return a non-negative integer
 */
async function resolveAwardedPoints(
  questId: string,
  taskId: string,
  fallback?: number,
): Promise<number> {
  const qSnap = await adminDb.collection("quests").doc(questId).get();
  const q = (qSnap.data() || {}) as QuestDoc;
  const t = Array.isArray(q.tasks)
    ? q.tasks.find((x) => x?.id === taskId)
    : undefined;
  const fromDef = t?.reward?.points ?? t?.points ?? fallback ?? 0;
  const n = Number(fromDef);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------- Route ----------
export async function POST(
  req: NextRequest,
  ctx: { params: { submissionId?: string } },
) {
  try {
    // Path param
    const submissionId = String(ctx.params?.submissionId || "");
    if (!submissionId) throw new HttpError(400, "submissionId is required");

    // AuthN
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) throw new HttpError(401, "Unauthorized");
    const decoded = await adminAuth.verifyIdToken(token).catch(() => null);
    if (!decoded?.uid) throw new HttpError(401, "Unauthorized");
    const uid = decoded.uid;

    // AuthZ
    await assertModerator(uid);

    // Body
    const { decision, note } = await parseBody(req);

    // Firestore TX
    const subRef = adminDb.collection("taskSubmissions").doc(submissionId);

    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(subRef);
      if (!snap.exists) throw new HttpError(404, "Submission not found");
      const sub = snap.data() as any;

      const currentStatus = String(
        sub?.status || "pending",
      ) as SubmissionStatus;
      if (currentStatus !== "pending")
        throw new HttpError(409, "Already moderated");

      const questId = String(sub?.questId || "");
      const taskId = String(sub?.taskId || "");
      const userId = String(sub?.userId || "");
      if (!questId || !taskId || !userId)
        throw new HttpError(400, "Invalid submission data");

      if (decision === "approve") {
        // 1) award points (server-side resolved), 2) update submission, 3) increment user points
        const awarded = await resolveAwardedPoints(
          questId,
          taskId,
          sub?.points,
        );

        // submission
        tx.update(subRef, {
          status: "approved",
          moderatedBy: uid,
          "timestamps.approvedAt": FieldValue.serverTimestamp(),
          ...(note ? { note } : {}),
        });

        // users/{userId}.points += awarded
        const userRef = adminDb.collection("users").doc(userId);
        tx.set(
          userRef,
          {
            points: FieldValue.increment(awarded),
            "timestamps.updatedAt": FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      } else {
        // reject: Updates submission only (does not add user points)
        tx.update(subRef, {
          status: "rejected",
          moderatedBy: uid,
          "timestamps.rejectedAt": FieldValue.serverTimestamp(),
          ...(note ? { note } : {}),
        });
      }
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e: any) {
    if (e instanceof HttpError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error("[moderations] InternalError:", e);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
