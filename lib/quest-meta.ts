// Utilities for resolving human-readable quest/task names from Firestore
// with in-memory caching.

"use client";

import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

/**
 * Normalized metadata for a quest
 */
export type QuestMeta = {
  title: string; // quests/{id}.title.en or fallback
  projectName: string; // quests/{id}.project.name
  tasks: Record<string, { label: string }>; // Map of tasks[id].label.en or fallback
};

// Promise-based cache to avoid duplicate fetches for the same questId/locale
const cache = new Map<string, Promise<QuestMeta>>();

/**
 * Fetch and normalize quest metadata from Firestore (with caching).
 * @param questId Quest document ID
 * @param locale Language locale (default: "en")
 * @returns Normalized quest metadata
 */
export async function fetchQuestMeta(
  questId: string,
  locale: "en" | string = "en",
): Promise<QuestMeta> {
  if (!questId) throw new Error("questId is required");
  const key = `${questId}:${locale}`;

  // Return cached promise if available
  const hit = cache.get(key);
  if (hit) return hit;

  // Create a new promise and store in cache
  const p = (async () => {
    const snap = await getDoc(doc(db, "quests", questId));
    if (!snap.exists()) {
      // Fallback: use questId as title, empty projectName and tasks
      return { title: questId, projectName: "", tasks: {} };
    }

    const raw: any = snap.data();

    // Title resolution with locale fallback
    const title =
      raw?.title?.[locale] ?? raw?.title?.en ?? raw?.title ?? questId;

    // Project name resolution
    const projectName = raw?.project?.name ?? "";

    // Tasks array → map of { id: { label } }
    const tasksArr: any[] = Array.isArray(raw?.tasks) ? raw.tasks : [];
    const tasks: Record<string, { label: string }> = {};

    for (const t of tasksArr) {
      const id = String(t?.id ?? "");
      if (!id) continue;

      // Task label resolution with locale fallback
      const label = t?.label?.[locale] ?? t?.label?.en ?? t?.label ?? id;
      tasks[id] = { label };
    }

    return { title, projectName, tasks };
  })();

  cache.set(key, p);
  return p;
}

/**
 * Resolve display labels for a specific quest/task pair.
 * @param questId Quest document ID
 * @param taskId Task ID
 * @param locale Language locale (default: "en")
 * @returns Quest title, project name, and task label for UI display
 */
export async function resolveQuestTaskLabels(
  questId: string,
  taskId: string,
  locale: "en" | string = "en",
): Promise<{ questTitle: string; projectName: string; taskLabel: string }> {
  const meta = await fetchQuestMeta(questId, locale);
  const taskLabel = meta.tasks[taskId]?.label ?? taskId; // fallback: show ID
  return { questTitle: meta.title, projectName: meta.projectName, taskLabel };
}

/**
 * Clear the in-memory quest metadata cache.
 * Useful for testing or manual reloads.
 */
export function clearQuestMetaCache() {
  cache.clear();
}
