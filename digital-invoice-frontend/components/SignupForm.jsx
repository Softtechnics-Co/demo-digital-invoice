"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";

export default function SignupForm({ allowRoleChoice }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "staff" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/auth/signup`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.error || "Signup failed");

      if (allowRoleChoice) {
        // Admin creating another account — stay on the page, reset the form
        setDone(true);
        setForm({ name: "", email: "", password: "", role: "staff" });
      } else {
        // Bootstrap — first admin was just created, send them to log in
        router.push("/login");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 bg-white border border-ledger-line p-7 rounded-lg shadow-[0_8px_30px_rgba(124,58,237,0.08)]"
    >
      <Field label="Full name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
      <Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
      <Field
        label="Password"
        type="password"
        value={form.password}
        onChange={(v) => setForm({ ...form, password: v })}
      />

      {allowRoleChoice && (
        <label className="block">
          <span className="text-xs font-medium text-gray-500">Role</span>
          <select
            className="mt-1 w-full border border-ledger-line bg-white rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ledger-accent/40 focus:border-ledger-accent transition"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      )}

      {error && (
        <p className="text-xs text-ledger-accent2 bg-ledger-accent2/10 rounded-md px-3 py-2">{error}</p>
      )}
      {done && (
        <p className="text-xs text-ledger-accent3 bg-ledger-accent3/10 rounded-md px-3 py-2">Account created.</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-ledger-hero text-white py-2.5 rounded-md text-sm font-medium hover:opacity-90 transition disabled:opacity-60 shadow-[0_4px_14px_rgba(124,58,237,0.35)]"
      >
        {loading ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

function Field({ label, value, onChange, type = "text" }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-500">{label}</span>
      <input
        type={type}
        required
        className="mt-1 w-full border border-ledger-line bg-white rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ledger-accent/40 focus:border-ledger-accent transition"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
