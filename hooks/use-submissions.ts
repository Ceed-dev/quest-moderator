"use client";

import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  SubmissionStatus,
  TaskSubmissionRow,
  parseSubmissionRow,
} from "@/types/submission";

/**
 * Subscribe submissions by status (default: "pending"), newest first.
 * Returns UI-friendly rows (doc id + createdAt).
 *
 * NOTE: Firestore may require a composite index on:
 *   collection: taskSubmissions
 *   fields: status (==), timestamps.submittedAt (desc)
 * If prompted in console, create it once.
 */
export function useSubmissions(status: SubmissionStatus = "pending") {
  const [submissions, setSubmissions] = useState<TaskSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);

    const colRef = collection(db, "taskSubmissions");
    const q = query(
      colRef,
      where("status", "==", status),
      orderBy("timestamps.submittedAt", "desc"),
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => parseSubmissionRow(d.id, d.data()));
        setSubmissions(rows);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [status]);

  return { submissions, loading, error };
}
