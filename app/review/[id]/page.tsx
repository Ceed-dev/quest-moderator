"use client"

import { AuthGuard } from "@/components/auth-guard"
import { useSubmission } from "@/hooks/use-submission"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import type { ModerationRequest } from "@/types/submission"
import { useAuth } from "@/contexts/auth-context"

interface ReviewPageProps {
  params: {
    id: string
  }
}

import type { TaskSubmission } from "@/types/submission"

const MOCK_SUBMISSIONS: TaskSubmission[] = [
  {
    id: "sub_001",
    userId: "user_alpha_very_long_id_123456789",
    questId: "quest_onboarding",
    taskId: "task_screenshot",
    status: "pending",
    evidence: [{ type: "image", url: "/official-document-stack.png" }],
    createdAt: new Date(Date.now() - 1000 * 60 * 5), // 5分前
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
    pointsAwarded: 15,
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
    pointsAwarded: 30,
  },
]

// ★ 追加: 一時バイパスON（確認が終わったら false に戻す）
const BYPASS_AUTH = true

// ★ 追加: BYPASS時は素通し、通常はAuthGuardで保護
const Wrap: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  BYPASS_AUTH ? <>{children}</> : <AuthGuard>{children}</AuthGuard>

export default function ReviewPage({ params }: ReviewPageProps) {
  // const { submission, loading, error } = useSubmission(params.id)
  const USE_MOCK = true
  const submission = USE_MOCK
    ? MOCK_SUBMISSIONS.find((s) => s.id === params.id)
    : undefined
  const loading = false
  const error = null
  const { user } = useAuth()
  const { toast } = useToast()
  const router = useRouter()
  const [points, setPoints] = useState(10)
  const [note, setNote] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleModeration = async (decision: "approve" | "reject") => {
    if (decision === "reject" && !note.trim()) {
      toast({
        title: "Error",
        description: "Note is required when rejecting a submission",
        variant: "destructive",
      })
      return
    }

    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to moderate submissions",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)

    try {
      // Get the ID token for authentication
      const idToken = await user.getIdToken()

      const moderationData: ModerationRequest = {
        submissionId: params.id,
        decision,
        note: note.trim() || undefined,
      }

      if (decision === "approve") {
        moderationData.points = points
      }

      const response = await fetch("/api/moderate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(moderationData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to moderate submission")
      }

      toast({
        title: "Success",
        description: `Submission ${decision === "approve" ? "approved" : "rejected"} successfully`,
      })

      router.push("/queue")
    } catch (err) {
      console.error("Error moderating submission:", err)
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to moderate submission",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <Wrap>
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </Wrap>
    )
  }

  if (error || !submission) {
    return (
      <Wrap>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-destructive mb-2">Error</h2>
            <p className="text-muted-foreground">{error || "Submission not found"}</p>
            <Button asChild className="mt-4">
              <Link href="/queue">Back to Queue</Link>
            </Button>
          </div>
        </div>
      </Wrap>
    )
  }

  const imageUrl = submission.evidence?.[0]?.url || "/placeholder.svg"

  return (
    <Wrap>
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto px-6 py-4">
            <Button variant="ghost" asChild className="mb-2">
              <Link href="/queue">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Queue
              </Link>
            </Button>
            <h1 className="text-2xl font-bold text-foreground">Review Submission</h1>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left Column - Image */}
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Evidence</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="relative aspect-square w-full max-w-md mx-auto">
                    <Image
                      src={imageUrl || "/placeholder.svg"}
                      alt="Submission evidence"
                      fill
                      className="object-cover rounded-lg border"
                      sizes="(max-width: 768px) 100vw, 50vw"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Details and Actions */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Submission Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">User ID</Label>
                    <p className="text-foreground">{submission.userId}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Quest ID</Label>
                    <p className="text-foreground">{submission.questId}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Task ID</Label>
                    <p className="text-foreground">{submission.taskId}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Created At</Label>
                    <p className="text-foreground">
                      {submission.createdAt.toLocaleDateString()} {submission.createdAt.toLocaleTimeString()}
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
                      onChange={(e) => setPoints(Number(e.target.value))}
                      min="0"
                      max="100"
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
                    <Button onClick={() => handleModeration("approve")} disabled={isSubmitting} className="flex-1">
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
    </Wrap>
  )
}
