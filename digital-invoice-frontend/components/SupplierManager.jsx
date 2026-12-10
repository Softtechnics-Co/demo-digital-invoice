"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { FormHeader, FormButtons, Lbl, inputCls } from "@/components/forms/FormKit";

const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad",
  "Gilgit-Baltistan",
  "Azad Kashmir",
];
const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];
const OUTSTANDING_ACCOUNTS = ["Payable To Supplier"];
const ADVANCE_ACCOUNTS = ["Advance To Supplier"];

const emptyForm = {
  name: "",
  address: "",
  phone: "",
  mobile: "",
  email: "",
  creditLimitDays: "",
  currency: "PKR",
  gstNo: "",
  ntnNo: "",
  outstandingAccount: "",
  advanceAccount: "",
  province: "",
};

const money = (n) => (Number(n) || 0).toLocaleString("en-PK");

export default function SupplierManager() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState("list"); // list | form
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setRows(await apiFetch("/api/suppliers"));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setMode("form");
  };

  const openEdit = (row) => {
    setEditingId(row._id);
    setForm({ ...emptyForm, ...row, creditLimitDays: row.creditLimitDays ?? "" });
    setMode("form");
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this supplier?")) return;
    try {
      await apiFetch(`/api/suppliers/${id}`, { method: "DELETE" });
      setRows((p) => p.filter((r) => r._id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return alert("Supplier Name is required");
    if (!form.outstandingAccount) return alert("Outstanding Account is required");
    if (!form.advanceAccount) return alert("Advance Account is required");
    if (!form.province) return alert("Province is required");
    setSaving(true);
    try {
      const body = JSON.stringify({ ...form, creditLimitDays: Number(form.creditLimitDays) || 0 });
      if (editingId) await apiFetch(`/api/suppliers/${editingId}`, { method: "PUT", body });
      else await apiFetch("/api/suppliers", { method: "POST", body });
      await load();
      setMode("list");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (mode === "form") {
    return (
      <form onSubmit={handleSave}>
        <FormHeader
          title="Supplier"
          crumbs={[{ label: "Home", href: "/dashboard" }, { label: "Setup" }, { label: "Supplier" }]}
          onCancel={() => setMode("list")}
          saving={saving}
        />

        <div className="grid md:grid-cols-2 gap-x-8 gap-y-4 max-w-6xl">
          <div>
            <Lbl req>Supplier Name</Lbl>
            <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="hidden md:block" />

          <div>
            <Lbl>Address</Lbl>
            <input className={inputCls} value={form.address} onChange={(e) => set("address", e.target.value)} />
          </div>
          <div>
            <Lbl>Phone</Lbl>
            <input className={inputCls} value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </div>

          <div>
            <Lbl>Mobile</Lbl>
            <input className={inputCls} value={form.mobile} onChange={(e) => set("mobile", e.target.value)} />
          </div>
          <div>
            <Lbl>Email</Lbl>
            <input type="email" className={inputCls} value={form.email} onChange={(e) => set("email", e.target.value)} />
          </div>

          <div>
            <Lbl>Credit Limit in days</Lbl>
            <input
              type="number"
              min="0"
              className={inputCls}
              value={form.creditLimitDays}
              onChange={(e) => set("creditLimitDays", e.target.value)}
            />
          </div>
          <div>
            <Lbl>Currency</Lbl>
            <select className={inputCls} value={form.currency} onChange={(e) => set("currency", e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <Lbl>GST No</Lbl>
            <input className={inputCls} value={form.gstNo} onChange={(e) => set("gstNo", e.target.value)} />
          </div>
          <div>
            <Lbl>NTN No</Lbl>
            <input className={inputCls} value={form.ntnNo} onChange={(e) => set("ntnNo", e.target.value)} />
          </div>

          <div>
            <Lbl req>Outstanding Account: (Use Account &quot;Payable To Supplier&quot;)</Lbl>
            <select
              className={inputCls}
              value={form.outstandingAccount}
              onChange={(e) => set("outstandingAccount", e.target.value)}
            >
              <option value=""></option>
              {OUTSTANDING_ACCOUNTS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <Lbl req>Advance Account: (Use Account &quot;Advance To Supplier&quot;)</Lbl>
            <select className={inputCls} value={form.advanceAccount} onChange={(e) => set("advanceAccount", e.target.value)}>
              <option value=""></option>
              {ADVANCE_ACCOUNTS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>

          <div>
            <Lbl req>Province</Lbl>
            <select className={inputCls} value={form.province} onChange={(e) => set("province", e.target.value)}>
              <option value=""></option>
              {PROVINCES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end border-t border-gray-200 mt-6 pt-4">
          <FormButtons onCancel={() => setMode("list")} saving={saving} />
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl text-ledger-ink">Supplier</h1>
          <p className="text-xs text-gray-500 mt-1">
            <span className="text-cyan-700">Home</span> / <span className="text-cyan-700">Setup</span> /{" "}
            <span className="text-cyan-700">Supplier</span>
          </p>
        </div>
        <button
          onClick={openAdd}
          className="bg-ledger-accent text-white text-lg leading-none w-9 h-9 rounded hover:opacity-90"
          title="Add Supplier"
        >
          +
        </button>
      </div>

      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}

      <div className="bg-white border border-ledger-line rounded-md overflow-x-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="bg-ledger-bg text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Supplier Name</th>
              <th className="px-4 py-3 font-medium">Mobile</th>
              <th className="px-4 py-3 font-medium">NTN No</th>
              <th className="px-4 py-3 font-medium">Province</th>
              <th className="px-4 py-3 font-medium text-right">Balance</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No suppliers yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r._id} className="border-t border-ledger-line">
                  <td className="px-4 py-3">{r.name}</td>
                  <td className="px-4 py-3">{r.mobile}</td>
                  <td className="px-4 py-3">{r.ntnNo}</td>
                  <td className="px-4 py-3">{r.province}</td>
                  <td className="px-4 py-3 text-right font-mono">{money(r.balance)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(r)} className="text-ledger-accent hover:underline mr-3 text-xs">Edit</button>
                    <button onClick={() => handleDelete(r._id)} className="text-ledger-accent2 hover:underline text-xs">Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
