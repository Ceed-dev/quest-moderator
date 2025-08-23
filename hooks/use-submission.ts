"use client";

import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { TaskSubmission } from "@/types/submission";

export function useSubmission(id: string) {
  const [submission, setSubmission] = useState<TaskSubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    const fetchSubmission = async () => {
      try {
        const docRef = doc(db, "taskSubmissions", id);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          setSubmission({
            id: docSnap.id,
            ...data,
            createdAt: data.createdAt?.toDate() || new Date(),
            moderatedAt: data.moderatedAt?.toDate(),
          } as TaskSubmission);
        } else {
          setError("Submission not found");
        }
      } catch (err) {
        console.error("Error fetching submission:", err);
        setError("Failed to fetch submission");
      } finally {
        setLoading(false);
      }
    };

    fetchSubmission();
  }, [id]);

  return { submission, loading, error };
}
