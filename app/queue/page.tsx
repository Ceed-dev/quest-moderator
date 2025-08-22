"use client"

import { AuthGuard } from "@/components/auth-guard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/contexts/auth-context"
import React, { useState, useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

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

function toDate(value: any): Date {
  if (value instanceof Date) return value
  if (typeof value === "number") return new Date(value)
  if (typeof value === "string") return new Date(value)
  if (value && typeof value.toDate === "function") return value.toDate() // Firestore Timestamp
  if (value && typeof value.seconds === "number") return new Date(value.seconds * 1000) // Firestore Timestamp object
  return new Date()
}

function truncateUserId(userId: string): string {
  if (userId.length <= 10) return userId
  return `${userId.slice(0, 6)}…${userId.slice(-4)}`
}

function formatRelativeTime(date: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffSeconds < 60) return `${diffSeconds}s ago`
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  return `${diffDays}d ago`
}

function formatAbsoluteTime(date: Date): string {
  return date
    .toLocaleString("sv-SE", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
    .replace("T", " ")
}

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast.success("Copied")
  } catch (err) {
    toast.error("Failed to copy")
  }
}

export default function QueuePage() {
  // const { submissions, loading, error } = useSubmissions("pending")
  const submissions = []
  const loading = false
  const error = null
  const { logout } = useAuth()
  const router = useRouter()

  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(1)
  const pageSize = 20

  const USE_MOCK = true
  const items = USE_MOCK ? MOCK_SUBMISSIONS : (submissions ?? [])
  const isLoading = USE_MOCK ? false : loading
  const err = USE_MOCK ? null : error

  const processedData = useMemo(() => {
    const sortedItems = [...items]
      .map((item) => ({
        ...item,
        createdAt: toDate(item.createdAt || item.timestamps?.submittedAt),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

    // Filter by search query
    const filteredItems = sortedItems.filter((item) => {
      if (!searchQuery) return true
      const query = searchQuery.toLowerCase()
      return (
        item.userId.toLowerCase().includes(query) ||
        item.questId.toLowerCase().includes(query) ||
        item.taskId.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query)
      )
    })

    // Paginate
    const totalItems = filteredItems.length
    const totalPages = Math.ceil(totalItems / pageSize)
    const start = (page - 1) * pageSize
    const end = start + pageSize
    const pageItems = filteredItems.slice(start, end)

    return {
      items: pageItems,
      totalItems,
      totalPages,
      currentPage: page,
    }
  }, [items, searchQuery, page, pageSize])

  React.useEffect(() => {
    setPage(1)
  }, [searchQuery])

  const handleRowClick = (submissionId: string) => {
    router.push(`/review/${submissionId}`)
  }

  const handleUserIdClick = async (e: React.MouseEvent, userId: string) => {
    e.stopPropagation()
    await copyToClipboard(userId)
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

  if (error) {
    return (
      <Wrap>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-destructive mb-2">Error</h2>
            <p className="text-muted-foreground">{String(error)}</p>
          </div>
        </div>
      </Wrap>
    )
  }

  return (
    <Wrap>
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card">
          <div className="container mx-auto px-6 py-4 flex justify-between items-center gap-4">
            <h1 className="text-2xl font-bold text-foreground">Pending Submissions ({processedData.totalItems})</h1>
            <div className="flex items-center gap-4">
              <Input
                placeholder="Search by user, quest, task, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="w-80"
              />
              <Button variant="outline" onClick={logout}>
                Sign Out
              </Button>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-6 py-8">
          <div className="border rounded-lg overflow-hidden">
            <div className="max-h-[70vh] overflow-auto">
              <table className="w-full">
                <thead className="bg-muted/50 sticky top-0 z-10">
                  <tr>
                    <th className="text-left p-4 font-medium">#</th>
                    <th className="text-left p-4 font-medium">User</th>
                    <th className="text-left p-4 font-medium">Quest</th>
                    <th className="text-left p-4 font-medium">Task</th>
                    <th className="text-right p-4 font-medium">Points</th>
                    <th className="text-left p-4 font-medium">Submitted</th>
                    <th className="text-right p-4 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {processedData.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-muted-foreground">
                        No pending submissions
                      </td>
                    </tr>
                  ) : (
                    processedData.items.map((submission, index) => (
                      <tr
                        key={submission.id}
                        className="border-t hover:bg-muted/30 transition-colors cursor-pointer"
                        onClick={() => handleRowClick(submission.id)}
                      >
                        <td className="p-4 text-sm text-muted-foreground">{(page - 1) * pageSize + index + 1}</td>
                        <td className="p-4">
                          <button
                            onClick={(e) => handleUserIdClick(e, submission.userId)}
                            className="font-mono text-sm hover:underline text-left"
                            title={`Click to copy: ${submission.userId}`}
                          >
                            {truncateUserId(submission.userId)}
                          </button>
                        </td>
                        <td className="p-4 font-mono text-sm">{submission.questId}</td>
                        <td className="p-4 font-mono text-sm">{submission.taskId}</td>
                        <td className="p-4 text-sm text-right">
                          {submission.points || submission.pointsAwarded || "-"}
                        </td>
                        <td
                          className="p-4 text-sm text-muted-foreground"
                          title={formatAbsoluteTime(submission.createdAt)}
                        >
                          {formatRelativeTime(submission.createdAt)}
                        </td>
                        <td className="p-4 text-right">
                          <Button asChild size="sm" onClick={(e) => e.stopPropagation()}>
                            <Link href={`/review/${submission.id}`}>Review</Link>
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {processedData.totalItems > 0 && (
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-muted-foreground">
                {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, processedData.totalItems)} of{" "}
                {processedData.totalItems}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  aria-label="Previous page"
                >
                  Prev
                </Button>
                {Array.from({ length: Math.min(5, processedData.totalPages) }, (_, i) => {
                  const pageNum = i + 1
                  return (
                    <Button
                      key={pageNum}
                      variant={page === pageNum ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPage(pageNum)}
                      aria-label={`Go to page ${pageNum}`}
                    >
                      {pageNum}
                    </Button>
                  )
                })}
                {processedData.totalPages > 5 && <span className="text-muted-foreground">...</span>}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(processedData.totalPages, p + 1))}
                  disabled={page === processedData.totalPages}
                  aria-label="Next page"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </Wrap>
  )
}
