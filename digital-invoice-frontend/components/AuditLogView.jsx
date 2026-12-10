"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { inputCls } from "@/components/forms/FormKit";

const ENTITIES = ["", "Invoice", "User", "Company", "Customer", "Supplier", "InventoryItem", "Site", "Store", "Category", "SalesTaxSlab"];

export default function AuditLogView() {
  const [entity, setEntity] = useState("");
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setRows(null);
    setError("");
    const q = entity ? `?entity=${encodeURIComponent(entity)}&limit=300` : "?limit=300";
    apiFetch(`/api/audit${q}`)
      .then(setRows)
      .catch((e) => setError(e.message));
  }, [entity]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between border-b border-gray-300 pb-3">
        <div>
          <h1 className="text-xl text-ledger-ink">Audit Log</h1>
          <p className="text-xs text-gray-500 mt-1">Who changed what, and when (latest first)</p>
        </div>
        <select className={`${inputCls} w-48`} value={entity} onChange={(e) => setEntity(e.target.value)}>
          {ENTITIES.map((e) => (
            <option key={e || "all"} value={e}>
              {e || "All"}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="text-ledger-accent2 text-sm">{error}</p>}
      {!error && rows === null && <p className="text-gray-500 text-sm">Loading…</p>}

      {rows && (
        <div className="bg-white border border-ledger-line rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-ledger-line">
                <th className="px-4 py-3 font-medium">Waqt</th>
                <th className="px-4 py-3 font-medium">User</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Entity</th>
                <th className="px-4 py-3 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-gray-500">No records yet.</td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r._id} className="border-b border-ledger-line last:border-0">
                  <td className="px-4 py-2 whitespace-nowrap text-gray-600">
                    {new Date(r.at).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}
                  </td>
                  <td className="px-4 py-2">{r.actorName || "—"}</td>
                  <td className="px-4 py-2">{r.action}</td>
                  <td className="px-4 py-2">{r.entity}</td>
                  <td className="px-4 py-2 text-gray-700">{r.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
