// -----------------------------------------------------------------------------
// Creates / updates moderators/{uid} right after a successful Google sign-in.
// The client must call this endpoint with a Firebase ID token in the
// Authorization header:  "Authorization: Bearer <ID_TOKEN>".
// No request body is required.
// -----------------------------------------------------------------------------

export const runtime = "nodejs"; // Admin SDK requires Node runtime
export const dynamic = "force-dynamic";
export const revalidate = 0;

import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";

export async function POST(req: NextRequest) {
  try {
    // --- 1) Extract & verify bearer token
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const idToken = authHeader.slice("Bearer ".length).trim();

    const decoded: DecodedIdToken = await adminAuth.verifyIdToken(idToken);

    // --- 2) Prepare normalized fields from token
    const uid = decoded.uid;
    const email = decoded.email ?? "unknown";
    const displayName = decoded.name ?? null;
    const photoURL = (decoded as any).picture ?? null;

    // --- 3) Upsert moderators/{uid}
    const ref = adminDb.doc(`moderators/${uid}`);
    const snap = await ref.get();
    const now = FieldValue.serverTimestamp();

    if (!snap.exists) {
      // Create new moderator doc on first sign-in
      await ref.set({
        uid,
        email,
        role: "pending",
        active: false, // must be flipped to true by an admin
        displayName,
        photoURL,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
        note: null,
        scopes: {},
      });
    } else {
      // Update only mutable fields (keep createdAt as is)
      await ref.update({
        email,
        displayName,
        photoURL,
        updatedAt: now,
        lastLoginAt: now,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    // Keep the message terse; details can be inspected in server logs.
    console.error("[post-signin] error:", err);
    return NextResponse.json(
      { error: err?.message ?? "Server error" },
      { status: 500 },
    );
  }
}
