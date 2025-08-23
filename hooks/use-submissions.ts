"use client";

import { useState, useEffect } from "react";
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { TaskSubmission } from "@/types/submission";

export function useSubmissions(status?: string) {
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      let q = query(
        collection(db, "taskSubmissions"),
        orderBy("createdAt", "desc"),
      );

      if (status) {
        q = query(
          collection(db, "taskSubmissions"),
          where("status", "==", status),
          orderBy("createdAt", "desc"),
        );
      }

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const submissionsData = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
            createdAt: doc.data().createdAt?.toDate() || new Date(),
            moderatedAt: doc.data().moderatedAt?.toDate(),
          })) as TaskSubmission[];

          setSubmissions(submissionsData);
          setLoading(false);
        },
        (err) => {
          console.error("Error fetching submissions:", err);
          setError("Failed to fetch submissions");
          setLoading(false);
        },
      );

      return unsubscribe;
    } catch (err) {
      console.error("Error setting up submissions listener:", err);
      setError("Failed to setup submissions listener");
      setLoading(false);
    }
  }, [status]);

  return { submissions, loading, error };
}
