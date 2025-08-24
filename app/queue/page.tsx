"use client";

/**
 * Page: /queue
 * Purpose: Pending submissions list (moderator-only)
 *
 * AuthZ
 *  - Only authorized moderators may enter (active && role in {'admin','moderator'})
 *
 * Data
 *  - Live Firestore subscription via useSubmissions("pending")
 *  - For each visible row, fetch quest/task metadata (title, project name, task label)
 *
 * UI
 *  - Client-side search (userId/questId/taskId/id)
 *  - Client-side pagination (PAGE_SIZE)
 *  - Row click → /review/[id]
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/auth-context";
import { useSubmissions } from "@/hooks/use-submissions";
import { fetchQuestMeta } from "@/lib/quest-meta";

// -----------------------------------------------------------------------------
// Config
// -----------------------------------------------------------------------------
const PAGE_SIZE = 20;

// -----------------------------------------------------------------------------
// Small view helpers (formatting, copy, etc.)
// -----------------------------------------------------------------------------
function truncateUserId(userId: string): string {
  return userId.length <= 10
    ? userId
    : `${userId.slice(0, 6)}…${userId.slice(-4)}`;
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const s = Math.floor(diff / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (s < 60) return `${s}s ago`;
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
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

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------
export default function QueuePage() {
  // Firestore data: already sorted by submittedAt desc and Date-normalized
  const {
    submissions,
    loading: dataLoading,
    error: dataError,
  } = useSubmissions("pending");

  // AuthZ
  const { logout, user, loading: authLoading, authorized } = useAuth();
  const router = useRouter();

  // Local UI state
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  // Guard: redirect unauthenticated → /login, unauthorized → /login?pending=1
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

  // Derived list: filter → paginate (client-side)
  const processed = useMemo(() => {
    const filtered = !searchQuery
      ? submissions
      : submissions.filter((s) => {
        const q = searchQuery.toLowerCase();
        return (
          s.userId.toLowerCase().includes(q) ||
          s.questId.toLowerCase().includes(q) ||
          s.taskId.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
        );
      });

    const total = filtered.length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    const start = (page - 1) * PAGE_SIZE;
    const items = filtered.slice(start, start + PAGE_SIZE);

    return { items, total, totalPages };
  }, [submissions, searchQuery, page]);

  // Reset to page 1 whenever search query changes
  useEffect(() => setPage(1), [searchQuery]);

  // questId → quest meta (page-scoped cache)
  type QuestMeta = Awaited<ReturnType<typeof fetchQuestMeta>>;
  type QuestMetaMap = Record<string, QuestMeta | undefined>;
  const [questMeta, setQuestMeta] = useState<QuestMetaMap>({});

  // Fetch quest/task metadata only for the quests currently visible on this page
  useEffect(() => {
    const ids = Array.from(new Set(processed.items.map((s) => s.questId)));
    if (ids.length === 0) return;

    let cancelled = false;

    (async () => {
      const entries: [string, QuestMeta | undefined][] = await Promise.all(
        ids.map(async (id): Promise<[string, QuestMeta | undefined]> => {
          try {
            const meta = await fetchQuestMeta(id);
            return [id, meta];
          } catch {
            // Keep UI resilient even if meta fetch fails
            return [id, undefined];
          }
        }),
      );

      if (cancelled) return;
      setQuestMeta((prev) => {
        const next: QuestMetaMap = { ...prev };
        for (const [id, meta] of entries) {
          if (meta) next[id] = meta;
        }
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [processed.items]);

  // Row handlers
  const handleRowClick = (id: string) => router.push(`/review/${id}`);
  const handleUserIdClick = async (
    e: React.MouseEvent,
    userId: string,
  ): Promise<void> => {
    e.stopPropagation();
    await copyToClipboard(userId);
  };

  // Loading & error states
  if (authLoading || dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }
  // Prevent flicker during redirect
  if (!user || !authorized) return null;

  if (dataError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-destructive mb-2">Error</h2>
          <p className="text-muted-foreground">{String(dataError)}</p>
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
            Pending Submissions ({processed.total})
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
                {processed.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center py-12 text-muted-foreground"
                    >
                      No pending submissions
                    </td>
                  </tr>
                ) : (
                  processed.items.map((s, i) => (
                    <tr
                      key={s.id}
                      className="border-t hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => handleRowClick(s.id)}
                    >
                      <td className="p-4 text-sm text-muted-foreground">
                        {(page - 1) * PAGE_SIZE + i + 1}
                      </td>
                      <td className="p-4">
                        <button
                          type="button"
                          onClick={(e) => handleUserIdClick(e, s.userId)}
                          className="font-mono text-sm hover:underline text-left"
                          title={`Click to copy: ${s.userId}`}
                        >
                          {truncateUserId(s.userId)}
                        </button>
                      </td>

                      {/* Quest column: show "project / title" if available, else questId */}
                      <td className="p-4 font-mono text-sm">
                        {(() => {
                          const meta = questMeta[s.questId];
                          if (!meta) return s.questId; // show ID until meta arrives
                          return meta.projectName
                            ? `${meta.projectName} / ${meta.title}`
                            : meta.title;
                        })()}
                      </td>

                      {/* Task column: show task label if available, else taskId */}
                      <td className="p-4 font-mono text-sm">
                        {(() => {
                          const meta = questMeta[s.questId];
                          const label = meta?.tasks?.[s.taskId]?.label;
                          return label ?? s.taskId; // fallback to ID
                        })()}
                      </td>

                      <td className="p-4 text-sm text-right">
                        {s.points ?? "-"}
                      </td>
                      <td
                        className="p-4 text-sm text-muted-foreground"
                        title={formatAbsoluteTime(s.createdAt)}
                      >
                        {formatRelativeTime(s.createdAt)}
                      </td>
                      <td className="p-4 text-right">
                        <Button
                          asChild
                          size="sm"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link href={`/review/${s.id}`}>Review</Link>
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
        {processed.total > 0 && (
          <div className="flex items-center justify-between mt-6">
            <div className="text-sm text-muted-foreground">
              {(page - 1) * PAGE_SIZE + 1}-
              {Math.min(page * PAGE_SIZE, processed.total)} of {processed.total}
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
                { length: Math.min(5, processed.totalPages) },
                (_, idx) => {
                  const n = idx + 1;
                  return (
                    <Button
                      key={n}
                      variant={page === n ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPage(n)}
                      aria-label={`Go to page ${n}`}
                    >
                      {n}
                    </Button>
                  );
                },
              )}
              {processed.totalPages > 5 && (
                <span className="text-muted-foreground">...</span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((p) => Math.min(processed.totalPages, p + 1))
                }
                disabled={page === processed.totalPages}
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
