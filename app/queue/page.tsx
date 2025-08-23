"use client";

/**
 * /queue – Pending Submissions List (moderator-only)
 * - AuthZ: Only authorized moderators (active && role in {admin, moderator})
 * - Data: Mock list for UI verification
 * - UI: Search, paging, row → /review/[id]
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";

import type { TaskSubmission } from "@/types/submission";

// ============================================================================
// Config / Mock
// ============================================================================
const PAGE_SIZE = 20;
const USE_MOCK = "true";

// Minimal mock data for layout verification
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

// ============================================================================
// Utils
// ============================================================================
function toDate(value: any): Date {
  if (value instanceof Date) return value;
  if (typeof value === "number") return new Date(value);
  if (typeof value === "string") return new Date(value);
  if (value && typeof value.toDate === "function") return value.toDate(); // Firestore Timestamp
  if (value && typeof value.seconds === "number")
    return new Date(value.seconds * 1000);
  return new Date();
}

function truncateUserId(userId: string): string {
  if (userId.length <= 10) return userId;
  return `${userId.slice(0, 6)}…${userId.slice(-4)}`;
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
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
    .replace("T", " ");
}

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("Failed to copy");
  }
}

// ============================================================================
// Page Component
// ============================================================================
export default function QueuePage() {
  // Future: replace with real hook
  // const { submissions, loading: dataLoading, error: dataError } = useSubmissions("pending")
  const submissions: TaskSubmission[] = [];
  const dataLoading = false;
  const dataError: unknown = null;

  const { logout, user, loading: authLoading, authorized } = useAuth();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  // Data source (mock vs real)
  const items = USE_MOCK ? MOCK_SUBMISSIONS : submissions;
  const isLoading = USE_MOCK ? false : dataLoading;
  const err = USE_MOCK ? null : dataError;

  // 🔐 AuthZ guard: unauthenticated → /login, not authorized → /login?pending=1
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

  // Derived / processed list (sort → filter → paginate)
  const processedData = useMemo(() => {
    const sortedItems = [...items]
      .map((item) => ({
        ...item,
        createdAt: toDate(
          item.createdAt || (item as any).timestamps?.submittedAt,
        ),
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const filtered = !searchQuery
      ? sortedItems
      : sortedItems.filter((item) => {
          const q = searchQuery.toLowerCase();
          return (
            item.userId.toLowerCase().includes(q) ||
            item.questId.toLowerCase().includes(q) ||
            item.taskId.toLowerCase().includes(q) ||
            item.id.toLowerCase().includes(q)
          );
        });

    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / PAGE_SIZE);
    const start = (page - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE;

    return {
      items: filtered.slice(start, end),
      totalItems,
      totalPages,
      currentPage: page,
    };
  }, [items, searchQuery, page]);

  // Reset to page-1 when search changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  // Row handlers
  const handleRowClick = (submissionId: string) => {
    router.push(`/review/${submissionId}`);
  };

  const handleUserIdClick = async (e: React.MouseEvent, userId: string) => {
    e.stopPropagation();
    await copyToClipboard(userId);
  };

  // Loading & Error states
  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // Prevent flicker during redirects
  if (!user || !authorized) return null;

  if (err) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-destructive mb-2">Error</h2>
          <p className="text-muted-foreground">{String(err)}</p>
        </div>
      </div>
    );
  }

  // Render
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center gap-4">
          <h1 className="text-2xl font-bold text-foreground">
            Pending Submissions ({processedData.totalItems})
          </h1>
          <div className="flex items-center gap-4">
            <Input
              placeholder="Search by user, quest, task, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              className="w-80"
              aria-label="Search submissions"
            />
            <Button variant="outline" onClick={logout}>
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* Table */}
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
                    <td
                      colSpan={7}
                      className="text-center py-12 text-muted-foreground"
                    >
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
                      <td className="p-4 text-sm text-muted-foreground">
                        {(page - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="p-4">
                        <button
                          onClick={(e) =>
                            handleUserIdClick(e, submission.userId)
                          }
                          className="font-mono text-sm hover:underline text-left"
                          title={`Click to copy: ${submission.userId}`}
                        >
                          {truncateUserId(submission.userId)}
                        </button>
                      </td>
                      <td className="p-4 font-mono text-sm">
                        {submission.questId}
                      </td>
                      <td className="p-4 font-mono text-sm">
                        {submission.taskId}
                      </td>
                      <td className="p-4 text-sm text-right">
                        {submission.points ?? "-"}
                      </td>
                      <td
                        className="p-4 text-sm text-muted-foreground"
                        title={formatAbsoluteTime(submission.createdAt)}
                      >
                        {formatRelativeTime(submission.createdAt)}
                      </td>
                      <td className="p-4 text-right">
                        <Button
                          asChild
                          size="sm"
                          onClick={(e) => e.stopPropagation()}
                        >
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

        {/* Pagination */}
        {processedData.totalItems > 0 && (
          <div className="flex items-center justify-between mt-6">
            <div className="text-sm text-muted-foreground">
              {(page - 1) * PAGE_SIZE + 1}-
              {Math.min(page * PAGE_SIZE, processedData.totalItems)} of{" "}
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
              {Array.from(
                { length: Math.min(5, processedData.totalPages) },
                (_, i) => {
                  const pageNum = i + 1;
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
                  );
                },
              )}
              {processedData.totalPages > 5 && (
                <span className="text-muted-foreground">...</span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(processedData.totalPages, p + 1))
                }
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
  );
}
