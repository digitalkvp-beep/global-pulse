"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Newspaper } from "lucide-react";
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const firebaseReady = isFirebaseClientConfigured();

  const [email, setEmail] = useState("editor@globalpulsedaily.co.in");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (firebaseReady) {
        const auth = await getFirebaseAuth();
        if (!auth) throw new Error("Firebase Auth not initialized.");
        const { signInWithEmailAndPassword } = await import("firebase/auth");
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const idToken = await cred.user.getIdToken();

        const res = await fetch("/api/admin/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });
        const text = await res.text();
        let data: { error?: string } = {};
        try {
          data = JSON.parse(text);
        } catch {
          // non-JSON response
        }
        if (!res.ok) throw new Error(data.error || text || "Sign-in failed.");
      } else {
        const res = await fetch("/api/admin/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, passcode: password }),
        });
        const text = await res.text();
        let data: { error?: string } = {};
        try {
          data = JSON.parse(text);
        } catch {
          // non-JSON response
        }
        if (!res.ok) throw new Error(data.error || text || "Sign-in failed.");
      }

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-xl shadow-sm p-8">
        <div className="flex items-center gap-2.5 justify-center mb-6">
          <Newspaper className="w-6 h-6 text-red-700" />
          <span className="font-serif text-2xl font-bold text-stone-950">
            Global <span className="text-red-700">Pulse</span>
          </span>
        </div>

        <h1 className="text-lg font-bold text-stone-900 text-center">
          Newsroom Editorial Sign In
        </h1>
        <p className="text-xs text-stone-500 text-center mt-1">
          {firebaseReady
            ? "Sign in with your Firebase Editorial account."
            : "Enter your Newsroom Editor email and passcode."}
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Editor Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:border-stone-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              {firebaseReady ? "Password" : "Newsroom Passcode"}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:border-stone-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-semibold rounded-md transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {loading ? "Signing in..." : "Sign In to Newsroom"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-stone-200 text-center">
          <Link
            href="/"
            className="text-xs text-stone-500 hover:text-stone-900 hover:underline"
          >
            ← Return to Global Pulse Front Page
          </Link>
        </div>
      </div>
    </div>
  );
}
