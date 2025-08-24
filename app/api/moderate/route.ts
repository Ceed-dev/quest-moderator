import { type NextRequest, NextResponse } from "next/server"
import { adminDb, adminAuth } from "@/lib/firebase-admin"
import type { ModerationRequest } from "@/types/submission"

export async function POST(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get("authorization")
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const idToken = authHeader.split("Bearer ")[1]

    // Verify the ID token
    let decodedToken
    try {
      decodedToken = await adminAuth.verifyIdToken(idToken)
    } catch (error) {
      console.error("Token verification failed:", error)
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    // Parse request body
    const body: ModerationRequest = await request.json()
    const { submissionId, decision, points, note } = body

    if (!submissionId || !decision) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (decision !== "approve" && decision !== "reject") {
      return NextResponse.json({ error: "Invalid decision" }, { status: 400 })
    }

    if (decision === "reject" && !note) {
      return NextResponse.json({ error: "Note is required for rejection" }, { status: 400 })
    }

    // Get the submission document
    const submissionRef = adminDb.collection("taskSubmissions").doc(submissionId)
    const submissionDoc = await submissionRef.get()

    if (!submissionDoc.exists) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 })
    }

    // Prepare update data
    const updateData: any = {
      status: decision === "approve" ? "approved" : "rejected",
      moderatedAt: new Date(),
      moderatorId: decodedToken.uid,
    }

    if (note) {
      updateData.note = note
    }

    if (decision === "approve" && points !== undefined) {
      updateData.points = points
    }

    // Update the submission
    await submissionRef.update(updateData)

    return NextResponse.json({
      success: true,
      message: `Submission ${decision === "approve" ? "approved" : "rejected"} successfully`,
    })
  } catch (error) {
    console.error("Error moderating submission:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
