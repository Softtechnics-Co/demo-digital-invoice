"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import SetupCrudPage, { FormField, TextInput } from "@/components/setups/SetupCrudPage";
import { apiFetch, fileToDataUrl } from "@/lib/api";

const emptyForm = {
  name: "",
  barcode: "",
  category: "",
  hsCode: "",
  hsDescription: "",
  uom: "PCS",
  site: "",
  stockBalance: 0,
  image: "",
  isSale: true,
  isPurchase: false,
  isService: false,
  active: true,
};

export default function InventoryPage() {
  const [categories, setCategories] = useState([]);
  const [sites, setSites] = useState([]);
  const [stockRowId, setStockRowId] = useState(null);
  const [stockForm, setStockForm] = useState({ qty: "", rate: "", date: "", note: "" });
  const [savingStock, setSavingStock] = useState(false);
  const [reloadFn, setReloadFn] = useState(null);
  const [historyRow, setHistoryRow] = useState(null);
  const [movements, setMovements] = useState([]);
  const [loadingMovements, setLoadingMovements] = useState(false);

  const openHistory = async (row) => {
    setHistoryRow(row);
    setLoadingMovements(true);
    try {
      const data = await apiFetch(`/api/inventory/${row._id}/movements`);
      setMovements(data);
    } catch (err) {
      setMovements([]);
    } finally {
      setLoadingMovements(false);
    }
  };

  useEffect(() => {
    apiFetch("/api/categories").then(setCategories).catch(() => {});
    apiFetch("/api/sites").then(setSites).catch(() => {});
  }, []);

  const handleSaveStockIn = async () => {
    if (!stockForm.qty || Number(stockForm.qty) <= 0) return;
    setSavingStock(true);
    try {
      await apiFetch(`/api/inventory/${stockRowId}/stock-in`, {
        method: "POST",
        body: JSON.stringify({
          qty: Number(stockForm.qty),
          rate: Number(stockForm.rate) || 0,
          date: stockForm.date || undefined,
          note: stockForm.note,
        }),
      });
      setStockRowId(null);
      setStockForm({ qty: "", rate: "", date: "", note: "" });
      if (reloadFn) await reloadFn();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingStock(false);
    }
  };

  return (
    <AppShell>
      <SetupCrudPage
        title="Inventory"
        apiPath="/api/inventory"
        emptyForm={emptyForm}
        rowActions={(row, reload) => (
          <>
            <button
              onClick={() => {
                setStockRowId(row._id);
                setStockForm({ qty: "", rate: "", date: "", note: "" });
                setReloadFn(() => reload);
              }}
              className="text-ledger-accent3 hover:underline mr-3 text-xs"
            >
              + Stock In
            </button>
            <button onClick={() => openHistory(row)} className="text-gray-500 hover:underline mr-3 text-xs">
              History
            </button>
          </>
        )}
        toFormValues={(row) => ({
          ...emptyForm,
          ...row,
          category: row.category?._id || row.category || "",
          site: row.site?._id || row.site || "",
        })}
        columns={[
          {
            key: "image",
            label: "",
            render: (r) =>
              r.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.image} alt={r.name} className="w-9 h-9 rounded-md object-cover border border-ledger-line" />
              ) : (
                <div className="w-9 h-9 rounded-md bg-ledger-bg border border-ledger-line" />
              ),
          },
          { key: "name", label: "Name" },
          { key: "hsCode", label: "HS Code" },
          { key: "hsDescription", label: "HS Description" },
          { key: "stockBalance", label: "Stock Balance" },
        ]}
        renderForm={(form, setForm) => (
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Name">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormField>
            <FormField label="Barcode">
              <TextInput value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
            </FormField>
            <FormField label="Category">
              <select
                className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </FormField>
            <FormField label="UOM">
              <TextInput value={form.uom} onChange={(e) => setForm({ ...form, uom: e.target.value })} />
            </FormField>
            <FormField label="HS Code">
              <TextInput value={form.hsCode} onChange={(e) => setForm({ ...form, hsCode: e.target.value })} />
            </FormField>
            <FormField label="Site">
              <select
                className="w-full border border-ledger-line bg-white rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent"
                value={form.site}
                onChange={(e) => setForm({ ...form, site: e.target.value })}
              >
                <option value="">Select site</option>
                {sites.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </FormField>
            <div className="col-span-2">
              <FormField label="HS Description">
                <TextInput value={form.hsDescription} onChange={(e) => setForm({ ...form, hsDescription: e.target.value })} />
              </FormField>
            </div>
            <FormField label="Stock Balance">
              <TextInput
                type="number"
                value={form.stockBalance}
                onChange={(e) => setForm({ ...form, stockBalance: e.target.value })}
              />
            </FormField>
            <div>
              <FormField label="Image">
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) setForm({ ...form, image: await fileToDataUrl(file) });
                  }}
                  className="text-sm"
                />
              </FormField>
            </div>
            <div className="col-span-2 flex gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
                Active
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.isSale} onChange={(e) => setForm({ ...form, isSale: e.target.checked })} />
                Sale
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.isPurchase} onChange={(e) => setForm({ ...form, isPurchase: e.target.checked })} />
                Purchase
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.isService} onChange={(e) => setForm({ ...form, isService: e.target.checked })} />
                Service
              </label>
            </div>
          </div>
        )}
      />

      {stockRowId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-md w-full max-w-sm p-6 space-y-4">
            <h2 className="text-lg font-serif text-ledger-ink">Record Stock In (Purchase)</h2>
            <FormField label="Qty">
              <TextInput
                type="number"
                value={stockForm.qty}
                onChange={(e) => setStockForm({ ...stockForm, qty: e.target.value })}
              />
            </FormField>
            <FormField label="Rate (per unit)">
              <TextInput
                type="number"
                value={stockForm.rate}
                onChange={(e) => setStockForm({ ...stockForm, rate: e.target.value })}
              />
            </FormField>
            <FormField label="Date">
              <TextInput
                type="date"
                value={stockForm.date}
                onChange={(e) => setStockForm({ ...stockForm, date: e.target.value })}
              />
            </FormField>
            <FormField label="Note (supplier, PO #, etc.)">
              <TextInput value={stockForm.note} onChange={(e) => setStockForm({ ...stockForm, note: e.target.value })} />
            </FormField>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setStockRowId(null)}
                className="px-4 py-2 text-sm border border-ledger-line rounded-md hover:bg-ledger-bg transition"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveStockIn}
                disabled={savingStock}
                className="px-4 py-2 text-sm bg-ledger-hero text-white rounded-md hover:opacity-90 transition disabled:opacity-60"
              >
                {savingStock ? "Saving…" : "Save Stock In"}
              </button>
            </div>
          </div>
        </div>
      )}

      {historyRow && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-md w-full max-w-lg max-h-[80vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-serif text-ledger-ink">Stock History — {historyRow.name}</h2>
              <button onClick={() => setHistoryRow(null)} className="text-gray-400 hover:text-ledger-accent2">
                ✕
              </button>
            </div>
            <p className="text-sm text-gray-500">
              Current balance: <span className="font-medium text-ledger-ink">{historyRow.stockBalance ?? 0}</span>
            </p>
            {loadingMovements ? (
              <p className="text-sm text-gray-400">Loading…</p>
            ) : movements.length === 0 ? (
              <p className="text-sm text-gray-400">No stock movements yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ledger-line text-left">
                    <th className="py-2 font-medium">Date</th>
                    <th className="py-2 font-medium">Type</th>
                    <th className="py-2 font-medium text-right">Qty</th>
                    <th className="py-2 font-medium text-right">Rate</th>
                    <th className="py-2 font-medium">Reference / Note</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m._id} className="border-b border-gray-100">
                      <td className="py-2">{new Date(m.date).toLocaleDateString("en-PK")}</td>
                      <td className={`py-2 font-medium ${m.type === "in" ? "text-ledger-accent3" : "text-ledger-accent2"}`}>
                        {m.type === "in" ? "Purchase (IN)" : "Sale (OUT)"}
                      </td>
                      <td className="py-2 text-right font-mono">{m.qty}</td>
                      <td className="py-2 text-right font-mono">{m.rate || "—"}</td>
                      <td className="py-2 text-gray-500">{[m.reference, m.note].filter(Boolean).join(" — ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
