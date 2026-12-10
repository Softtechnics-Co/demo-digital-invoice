"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { API_URL } from "@/lib/api";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: form.identifier.trim(),
          password: form.password,
        }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || "Login failed");

      router.push(searchParams.get("next") || "/");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "mt-1.5 w-full border border-slate-200 bg-white rounded-lg px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 bg-white border border-slate-200/70 p-7 rounded-2xl shadow-[0_10px_40px_rgba(37,99,235,0.10)]"
    >
      <label className="block">
        <span className="text-xs font-semibold text-slate-600">NTN / CNIC</span>
        <input
          type="text"
          required
          autoFocus
          inputMode="numeric"
          placeholder="NTN (7 digits) ya CNIC (13 digits)"
          autoComplete="username"
          className={inputCls}
          value={form.identifier}
          onChange={(e) => setForm({ ...form, identifier: e.target.value })}
        />
      </label>

      <label className="block">
        <span className="text-xs font-semibold text-slate-600">Password</span>
        <input
          type="password"
          required
          autoComplete="current-password"
          placeholder="Enter your password"
          className={inputCls}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
      </label>

      {error && (
        <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{error}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-gradient-to-r from-indigo-500 to-blue-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition disabled:opacity-60 shadow-[0_6px_18px_rgba(37,99,235,0.35)]"
      >
        {loading ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}