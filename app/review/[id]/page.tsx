"use client";

/**
 * Page: /review/[id]
 * Purpose: Single submission review (moderator-only)
 * AuthZ: Only authorized moderators (active && role in {'admin','moderator'})
 * Data: Realtime subscribe to Firestore taskSubmissions/{id}
 * NOTE: Approve/Reject is still mock; wire to /api/moderate later.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { db } from "@/lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import type { TaskSubmissionRow } from "@/types/submission";
import { parseSubmissionRow } from "@/types/submission";

export default function ReviewPage() {
  // ---------------------------------------------------------------------------
  // Router & params
  // ---------------------------------------------------------------------------
  const { id: submissionId } = useParams() as { id: string };
  const router = useRouter();

  // ---------------------------------------------------------------------------
  // AuthZ
  // ---------------------------------------------------------------------------
  const { user, authorized, loading: authLoading } = useAuth();

  // ---------------------------------------------------------------------------
  // Data (Firestore subscribe: taskSubmissions/{id})
  // ---------------------------------------------------------------------------
  const [submission, setSubmission] = useState<TaskSubmissionRow | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<unknown>(null);

  useEffect(() => {
    if (!submissionId) {
      setDataError("Invalid submission id");
      setDataLoading(false);
      return;
    }
    setDataLoading(true);
    setDataError(null);

    const ref = doc(db, "taskSubmissions", submissionId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setSubmission(null);
          setDataError("Submission not found");
        } else {
          setSubmission(parseSubmissionRow(snap.id, snap.data()));
        }
        setDataLoading(false);
      },
      (err) => {
        setDataError(err);
        setDataLoading(false);
      },
    );
    return () => unsub();
  }, [submissionId]);

  // ---------------------------------------------------------------------------
  // UI state
  // ---------------------------------------------------------------------------
  const { toast } = useToast();
  const [points, setPoints] = useState(10);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // When data arrives, prefill points (for convenience)
  useEffect(() => {
    if (submission?.points != null) setPoints(submission.points);
  }, [submission?.points]);

  // ---------------------------------------------------------------------------
  // Guard redirects: unauth → /login, pending/denied → /login?pending=1
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!authorized) {
      router.replace("/login?pending=1");
    }
  }, [authLoading, user, authorized, router]);

  // ---------------------------------------------------------------------------
  // Approve / Reject (mocked; wire to /api/moderate later)
  // ---------------------------------------------------------------------------
  const handleModeration = async (decision: "approve" | "reject") => {
    if (!submissionId) {
      toast({
        title: "Error",
        description: "Invalid submission ID",
        variant: "destructive",
      });
      return;
    }
    if (decision === "reject" && !note.trim()) {
      toast({
        title: "Error",
        description: "Note is required when rejecting a submission",
        variant: "destructive",
      });
      return;
    }
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to moderate submissions",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Next step (real API):
      // const idToken = await user.getIdToken();
      // await fetch("/api/moderate", { method:"POST", headers:{ "Content-Type":"application/json", Authorization:`Bearer ${idToken}` }, body: JSON.stringify({ submissionId, decision, points, note: note.trim() || undefined }) });

      toast({
        title: "Success",
        description: `Submission ${decision === "approve" ? "approved" : "rejected"} (mock)`,
      });
      router.push("/queue");
    } catch (err) {
      console.error("Error moderating submission:", err);
      toast({
        title: "Error",
        description:
          err instanceof Error ? err.message : "Failed to moderate submission",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Early returns (loading / redirecting / error)
  // ---------------------------------------------------------------------------
  if (authLoading || dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }
  // Avoid flicker while redirecting
  if (!user || !authorized) return null;

  if (dataError || !submission) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-destructive mb-2">Error</h2>
          <p className="text-muted-foreground">
            {String(dataError || "Submission not found")}
          </p>
          <Button asChild className="mt-4">
            <Link href="/queue">Back to Queue</Link>
          </Button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const imageUrl = submission.imageUrl || "/placeholder.svg";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4">
          <Button variant="ghost" asChild className="mb-2">
            <Link href="/queue">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Queue
            </Link>
          </Button>
          <h1 className="text-2xl font-bold text-foreground">
            Review Submission
          </h1>
        </div>
      </header>

      {/* Body */}
      <main className="container mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - Evidence */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Evidence</CardTitle>
              </CardHeader>
              <CardContent>
                {/* fixed-height canvas for the image */}
                <div className="relative w-full h-[70vh] md:h-[75vh] bg-muted rounded-lg border">
                  {(() => {
                    const originalUrl = imageUrl || "/placeholder.svg";
                    return (
                      <Image
                        src={originalUrl}
                        alt="Submission evidence"
                        fill
                        className="object-contain object-center select-none"
                        sizes="100vw"
                        priority
                        draggable={false}
                      />
                    );
                  })()}
                </div>

                {/* Original-size link centered under the image */}
                <div className="mt-3 flex justify-center">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="mx-auto"
                  >
                    <a
                      href={imageUrl || "/placeholder.svg"}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open original
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Details & Actions */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Submission Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">
                    User ID
                  </Label>
                  <p className="text-foreground">{submission.userId}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">
                    Quest ID
                  </Label>
                  <p className="text-foreground">{submission.questId}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">
                    Task ID
                  </Label>
                  <p className="text-foreground">{submission.taskId}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">
                    Created At
                  </Label>
                  <p className="text-foreground">
                    {submission.createdAt.toLocaleDateString()}{" "}
                    {submission.createdAt.toLocaleTimeString()}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Moderation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="points">Points</Label>
                  <Input
                    id="points"
                    type="number"
                    value={points}
                    onChange={(e) =>
                      setPoints(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      )
                    }
                    min={0}
                    max={100}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="note">Note</Label>
                  <Textarea
                    id="note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add a note (required for rejection)"
                    className="mt-1"
                    rows={3}
                  />
                </div>
                <div className="flex gap-4 pt-4">
                  <Button
                    onClick={() => handleModeration("approve")}
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    {isSubmitting ? "Processing..." : "Approve"}
                  </Button>
                  <Button
                    onClick={() => handleModeration("reject")}
                    disabled={isSubmitting}
                    variant="outline"
                    className="flex-1"
                  >
                    {isSubmitting ? "Processing..." : "Reject"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
