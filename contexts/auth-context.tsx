"use client";

/**
 * AuthContext
 * - Provides Firebase Auth user + loading states
 * - Subscribes to moderators/{uid} and derives "authorized" / "isPending"
 * - Exposes Google sign-in and logout helpers
 */

import type React from "react";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";

import { auth, db } from "@/lib/firebase";
import type { ModeratorDoc, ModeratorRole } from "@/types/moderator";
import { parseModerator } from "@/types/moderator";

// -----------------------------
// Context types
// -----------------------------
interface AuthContextType {
  user: User | null;
  loading: boolean; // Firebase Auth loading state
  mod?: ModeratorDoc | null; // moderators/{uid} document (null if not found)
  modLoading: boolean; // moderators doc loading state
  authorized: boolean; // true if active && role in {"admin","moderator"}
  isPending: boolean; // true if not authorized (pending / inactive / missing)
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

// -----------------------------
// Context
// -----------------------------
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// -----------------------------
// Provider
// -----------------------------
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Auth user state
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Moderator doc state
  const [mod, setMod] = useState<ModeratorDoc | null>(null);
  const [modLoading, setModLoading] = useState(false);

  /**
   * Subscribe to Firebase Auth state
   */
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  /**
   * Subscribe to `moderators/{uid}` in real-time when logged in
   */
  useEffect(() => {
    // No user → reset and stop
    if (!user) {
      setMod(null);
      setModLoading(false);
      return;
    }

    setModLoading(true);
    const ref = doc(db, "moderators", user.uid);

    const unsubscribe = onSnapshot(
      ref,
      (snap) => {
        setMod(snap.exists() ? parseModerator(snap.data()) : null);
        setModLoading(false);
      },
      // On error, just stop loading and keep current value (null or previous)
      () => setModLoading(false),
    );

    return unsubscribe;
  }, [user]);

  /**
   * Derived flags
   */
  const authorized = useMemo(() => {
    if (!mod) return false;
    const role = (mod.role as ModeratorRole) || "pending";
    return Boolean(mod.active) && (role === "admin" || role === "moderator");
  }, [mod]);

  const isPending = useMemo(() => !authorized, [authorized]);

  /**
   * Google Sign-In
   * - Ensures server gets a fresh ID token via /api/post-signin
   */
  const signInWithGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);

      // Force refresh token and inform server (creates/updates moderators/{uid})
      const t = await auth.currentUser?.getIdToken(true);
      if (t) {
        const res = await fetch("/api/post-signin", {
          method: "POST",
          headers: { Authorization: `Bearer ${t}` },
          cache: "no-store",
        });
        if (!res.ok) {
          // Keep UI silent; log for debugging only
          console.warn("post-signin failed:", await res.text());
        }
      }
    } catch (e) {
      console.error("[signInWithGoogle] error:", e);
    }
  };

  /**
   * Logout
   */
  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        mod,
        modLoading,
        authorized,
        isPending,
        signInWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// -----------------------------
// Hook
// -----------------------------
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
