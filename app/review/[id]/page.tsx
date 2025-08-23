"use client";

/**
 * Page: /review/[id]
 * Purpose: Single submission review screen (moderator-only).
 * Policy:
 *  - AuthZ: Only authorized moderators (active && role in {admin, moderator})
 *  - Data: Uses mock items for UI verification. Replace with real hook later.
 */

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { useSubmission } from "@/hooks/use-submission" // ← switch to real data later
import type { TaskSubmission } from "@/types/submission";

// -----------------------------------------------------------------------------
// Mock data (UI only)
// -----------------------------------------------------------------------------
const MOCK_SUBMISSIONS: TaskSubmission[] = [
  {
    id: "sub_001",
    userId: "user_alpha_very_long_id_123456789",
    questId: "quest_onboarding",
    taskId: "task_screenshot",
    status: "pending",
    evidence: [{ type: "image", url: "/official-document-stack.png" }],
    createdAt: new Date(Date.now() - 1000 * 60 * 5),
    points: 10,
  },
  {
    id: "sub_002",
    userId: "user_bravo",
    questId: "quest_growth",
    taskId: "task_share",
    status: "pending",
    evidence: [{ type: "image", url: "/official-document-stack.png" }],
    createdAt: new Date(Date.now() - 1000 * 60 * 30),
    points: 15,
  },
  {
    id: "sub_003",
    userId: "user_charlie_medium_length",
    questId: "quest_event",
    taskId: "task_attend",
    status: "pending",
    evidence: [{ type: "image", url: "/official-document-stack.png" }],
    createdAt: new Date(Date.now() - 1000 * 60 * 60),
  },
  {
    id: "sub_004",
    userId: "user_delta",
    questId: "quest_color",
    taskId: "task_draw_nft",
    status: "pending",
    evidence: [{ type: "image", url: "/official-document-stack.png" }],
    createdAt: new Date(Date.now() - 1000 * 60 * 90),
    points: 25,
  },
  {
    id: "sub_005",
    userId: "user_echo_extremely_long_user_id_for_testing_truncation",
    questId: "quest_speedrun",
    taskId: "task_timeattack",
    status: "pending",
    evidence: [{ type: "image", url: "/official-document-stack.png" }],
    createdAt: new Date(Date.now() - 1000 * 60 * 120),
    points: 30,
  },
];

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
  // Data source (mock) — replace with real hook later
  // const { submission, loading: dataLoading, error: dataError } = useSubmission(submissionId)
  // For now:
  const USE_MOCK = true;
  const submission = useMemo(
    () =>
      USE_MOCK
        ? MOCK_SUBMISSIONS.find((s) => s.id === submissionId)
        : undefined,
    [submissionId],
  );
  const dataLoading = false;
  const dataError: unknown = null;

  // ---------------------------------------------------------------------------
  // UI state
  // ---------------------------------------------------------------------------
  const { toast } = useToast();
  const [points, setPoints] = useState(10);
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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
  // Approve / Reject (mocked; wire to API later)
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
      // Later:
      // const idToken = await user.getIdToken();
      // await fetch("/api/moderate", { method: "POST", headers: {...}, body: JSON.stringify({...}) })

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
  const imageUrl = submission.evidence?.[0]?.url || "/placeholder.svg";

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
                <div className="relative aspect-square w-full max-w-md mx-auto">
                  <Image
                    src={imageUrl}
                    alt="Submission evidence"
                    fill
                    className="object-cover rounded-lg border"
                    sizes="(max-width: 768px) 100vw, 50vw"
                  />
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
