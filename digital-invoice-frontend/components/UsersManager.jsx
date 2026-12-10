"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { inputCls, Lbl } from "@/components/forms/FormKit";

const MIN_PASSWORD = 8;

export default function UsersManager() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = () =>
    apiFetch("/api/users")
      .then(setUsers)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const run = async (id, fn) => {
    setBusyId(id);
    try {
      await fn();
      await load();
    } catch (e) {
      alert(e.message);
    } finally {
      setBusyId("");
    }
  };

  const changeRole = (u, role) =>
    run(u.id, () => apiFetch(`/api/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ role }) }));

  const toggleActive = (u) =>
    run(u.id, () =>
      apiFetch(`/api/users/${u.id}`, { method: "PATCH", body: JSON.stringify({ active: !u.active }) })
    );

  const resetPassword = (u) => {
    const pw = prompt(`${u.email} new password (at least ${MIN_PASSWORD} characters):`);
    if (!pw) return;
    run(u.id, () =>
      apiFetch(`/api/users/${u.id}/reset-password`, { method: "POST", body: JSON.stringify({ newPassword: pw }) })
    ).then(() => alert("Password has been reset."));
  };

  const removeUser = (u) => {
    if (!confirm(`Delete ${u.email}?`)) return;
    run(u.id, () => apiFetch(`/api/users/${u.id}`, { method: "DELETE" }));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="flex items-center justify-between border-b border-gray-300 pb-3">
        <div>
          <h1 className="text-xl text-ledger-ink">Users</h1>
          <p className="text-xs text-gray-500 mt-1">Manage roles, status and passwords</p>
        </div>
        <Link href="/signup" className="text-sm px-3 py-2 rounded bg-ledger-accent text-white hover:opacity-90">
          + New account
        </Link>
      </div>

      {error && <p className="text-ledger-accent2 text-sm">{error}</p>}
      {!error && users === null && <p className="text-gray-500 text-sm">Loading…</p>}

      {users && (
        <div className="bg-white border border-ledger-line rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-ledger-line">
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-ledger-line last:border-0">
                  <td className="px-4 py-3">{u.name}</td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={busyId === u.id}
                      onChange={(e) => changeRole(u, e.target.value)}
                      className="border border-gray-300 rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="admin">admin</option>
                      <option value="staff">staff</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span className={u.active ? "text-emerald-700" : "text-rose-600"}>
                      {u.active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button onClick={() => toggleActive(u)} disabled={busyId === u.id} className="btn-sm">
                      {u.active ? "Disable" : "Enable"}
                    </button>
                    <button onClick={() => resetPassword(u)} disabled={busyId === u.id} className="btn-sm">
                      Reset password
                    </button>
                    <button onClick={() => removeUser(u)} disabled={busyId === u.id} className="btn-sm text-ledger-accent2">
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ChangeMyPassword />
    </div>
  );
}

function ChangeMyPassword() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg("");
    if (form.newPassword.length < MIN_PASSWORD) return setMsg(`New password must be at least ${MIN_PASSWORD} characters.`);
    if (form.newPassword !== form.confirm) return setMsg("New password and confirm password do not match.");
    setSaving(true);
    try {
      await apiFetch("/api/users/me/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
      });
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      setMsg("Password changed.");
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-white border border-ledger-line rounded-lg p-5 max-w-md space-y-4">
      <h2 className="text-base text-ledger-ink">Mera password badlo</h2>
      <div>
        <Lbl req>Current password</Lbl>
        <input type="password" className={inputCls} value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} />
      </div>
      <div>
        <Lbl req>New password</Lbl>
        <input type="password" className={inputCls} value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })} />
      </div>
      <div>
        <Lbl req>Confirm new password</Lbl>
        <input type="password" className={inputCls} value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
      </div>
      {msg && <p className="text-sm text-gray-700">{msg}</p>}
      <button type="submit" disabled={saving} className="text-sm px-4 py-2 rounded bg-ledger-accent text-white disabled:opacity-60">
        {saving ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
