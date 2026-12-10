"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { FormHeader, Lbl, inputCls, roCls, cellCls, cellRoCls } from "@/components/forms/FormKit";

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
const fmt = (v) => n(v).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uid = () => Math.random().toString(36).slice(2, 10);
const todayIso = () => new Date().toISOString().slice(0, 10);

const blankRow = () => ({
  id: uid(),
  itemId: "",
  productCode: "",
  productName: "",
  warehouse: "",
  stockAvailable: 0,
  qty: "",
  unit: "",
  rate: "",
  discountPct: "",
  taxPct: "",
  lastRate: 0,
});

function calcRow(r) {
  const amount = r2(n(r.qty) * n(r.rate));
  const discountAmount = r2((amount * n(r.discountPct)) / 100);
  const taxAmount = r2(((amount - discountAmount) * n(r.taxPct)) / 100);
  return { amount, discountAmount, taxAmount, net: r2(amount - discountAmount + taxAmount) };
}

const COLS = [
  ["Document", 70],
  ["Product Code", 100],
  ["Product Name", 220],
  ["Warehouse", 140],
  ["Stock Available", 90],
  ["Quantity", 90],
  ["Unit", 80],
  ["Rate", 100],
  ["Amount", 110],
  ["Discount Percent", 90],
  ["Discount Amount", 110],
  ["Tax Percent", 80],
  ["Tax Amount", 100],
  ["Net Amount", 120],
];

export default function PurchaseInvoiceManager() {
  const [mode, setMode] = useState("list");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [stores, setStores] = useState([]);

  const [editingId, setEditingId] = useState(null);
  const [docNo, setDocNo] = useState("Auto");
  const [type, setType] = useState("Credit");
  const [date, setDate] = useState(todayIso());
  const [supplier, setSupplier] = useState("");
  const [remarks, setRemarks] = useState("");
  const [prevBalance, setPrevBalance] = useState(0);
  const [lastRate, setLastRate] = useState("");
  const [rows, setRows] = useState([blankRow()]);
  const [cartage, setCartage] = useState("0.00");
  const [saving, setSaving] = useState(false);

  const loadList = async () => {
    setLoading(true);
    try {
      setList(await apiFetch("/api/purchase-invoices"));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadLookups = () => {
    apiFetch("/api/suppliers").then(setSuppliers).catch(() => {});
    apiFetch("/api/inventory").then(setProducts).catch(() => {});
    apiFetch("/api/stores").then(setStores).catch(() => {});
  };

  useEffect(() => {
    loadList();
    loadLookups();
  }, []);

  const totals = useMemo(() => {
    const calc = rows.map(calcRow);
    const sum = (f) => r2(calc.reduce((s, c) => s + f(c), 0));
    const totalNet = r2(sum((c) => c.net) + n(cartage));
    return {
      qty: r2(rows.reduce((s, r) => s + n(r.qty), 0)),
      amount: sum((c) => c.amount),
      discount: sum((c) => c.discountAmount),
      tax: sum((c) => c.taxAmount),
      net: totalNet,
    };
  }, [rows, cartage]);

  const resetForm = () => {
    setEditingId(null);
    setDocNo("Auto");
    setType("Credit");
    setDate(todayIso());
    setSupplier("");
    setRemarks("");
    setPrevBalance(0);
    setLastRate("");
    setRows([blankRow()]);
    setCartage("0.00");
  };

  const openAdd = () => {
    resetForm();
    loadLookups();
    setMode("form");
  };

  const openEdit = async (id) => {
    try {
      loadLookups();
      const inv = await apiFetch(`/api/purchase-invoices/${id}`);
      setEditingId(inv._id);
      setDocNo(inv.number);
      setType(inv.type || "Credit");
      setDate(String(inv.date).slice(0, 10));
      setSupplier(inv.supplier?._id || inv.supplier || "");
      setRemarks(inv.remarks || "");
      setPrevBalance(inv.previousBalance || 0);
      setLastRate("");
      setRows(
        inv.items.length
          ? inv.items.map((it) => ({
              id: uid(),
              itemId: it.itemId || "",
              productCode: it.productCode || "",
              productName: it.productName || "",
              warehouse: it.warehouse || "",
              stockAvailable: it.stockAvailable || 0,
              qty: it.qty || "",
              unit: it.unit || "",
              rate: it.rate || "",
              discountPct: it.discountPct || "",
              taxPct: it.taxPct || "",
              lastRate: 0,
            }))
          : [blankRow()]
      );
      setCartage(String(inv.cartageAmount ?? 0));
      setMode("form");
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this purchase invoice? Stock and supplier balance will be reversed.")) return;
    try {
      await apiFetch(`/api/purchase-invoices/${id}`, { method: "DELETE" });
      await loadList();
    } catch (err) {
      alert(err.message);
    }
  };

  const onSupplierChange = (id) => {
    setSupplier(id);
    const s = suppliers.find((x) => x._id === id);
    setPrevBalance(s ? s.balance || 0 : 0);
  };

  const patchRow = (id, patch) => setRows((p) => p.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = (afterId) =>
    setRows((p) => {
      const i = afterId ? p.findIndex((r) => r.id === afterId) : p.length - 1;
      const next = [...p];
      next.splice(i + 1, 0, blankRow());
      return next;
    });
  const removeRow = (id) => setRows((p) => (p.length === 1 ? [blankRow()] : p.filter((r) => r.id !== id)));

  const pickProduct = async (rowId, itemId) => {
    const p = products.find((x) => x._id === itemId);
    if (!p) return patchRow(rowId, { itemId: "", productCode: "", productName: "", unit: "", stockAvailable: 0, lastRate: 0 });
    patchRow(rowId, {
      itemId: p._id,
      productCode: p.barcode || "",
      productName: p.name,
      unit: p.uom || "",
      stockAvailable: p.stockBalance || 0,
    });
    try {
      const { rate } = await apiFetch(`/api/purchase-invoices/last-rate/${p._id}`);
      patchRow(rowId, { lastRate: rate || 0 });
      setLastRate(String(rate || 0));
    } catch {
      setLastRate("");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!date) return alert("Document Date is required");
    if (!supplier) return alert("Please select a Supplier");
    if (!rows.some((r) => r.itemId && n(r.qty) > 0)) return alert("Add at least one product with quantity");
    setSaving(true);
    try {
      const body = JSON.stringify({
        type,
        date,
        supplier,
        remarks,
        cartageAmount: n(cartage),
        items: rows
          .filter((r) => r.itemId && n(r.qty) > 0)
          .map((r) => ({
            itemId: r.itemId,
            productCode: r.productCode,
            productName: r.productName,
            warehouse: r.warehouse,
            stockAvailable: r.stockAvailable,
            qty: n(r.qty),
            unit: r.unit,
            rate: n(r.rate),
            discountPct: n(r.discountPct),
            taxPct: n(r.taxPct),
          })),
      });
      if (editingId) await apiFetch(`/api/purchase-invoices/${editingId}`, { method: "PUT", body });
      else await apiFetch("/api/purchase-invoices", { method: "POST", body });
      await loadList();
      loadLookups();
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
          title="Purchase Invoice"
          crumbs={[{ label: "Home", href: "/dashboard" }, { label: "Inventory" }, { label: "Purchase Invoice" }]}
          onCancel={() => setMode("list")}
          saving={saving}
        />

        <div className="grid md:grid-cols-3 gap-x-6 gap-y-4 mb-4">
          <div>
            <Lbl>Invoice Type</Lbl>
            <div className="flex items-center gap-6 text-sm pt-2">
              {["Credit", "Cash"].map((t) => (
                <label key={t} className="flex items-center gap-2">
                  <input type="radio" name="ptype" checked={type === t} onChange={() => setType(t)} />
                  {t}
                </label>
              ))}
            </div>
          </div>
          <div>
            <Lbl>Document No.</Lbl>
            <input readOnly className={roCls + " text-left"} value={docNo} />
          </div>
          <div>
            <Lbl req>Document Date</Lbl>
            <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <div>
            <Lbl>Supplier</Lbl>
            <select className={inputCls} value={supplier} onChange={(e) => onSupplierChange(e.target.value)}>
              <option value=""></option>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-x-6 gap-y-4 mb-5">
          <div className="md:col-span-1">
            <Lbl>Remarks</Lbl>
            <input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </div>
          <div>
            <Lbl>Previous Balance</Lbl>
            <input readOnly className={roCls} value={fmt(prevBalance)} />
          </div>
          <div>
            <Lbl>Last Rate</Lbl>
            <input readOnly className={roCls} value={lastRate === "" ? "" : fmt(lastRate)} />
          </div>
        </div>

        <div className="overflow-x-auto border border-gray-200 rounded">
          <table className="text-xs" style={{ minWidth: 1560 }}>
            <thead className="bg-gray-50">
              <tr>
                <th className="p-2 w-10">
                  <button
                    type="button"
                    onClick={() => addRow()}
                    className="w-7 h-7 rounded bg-ledger-ink text-white text-base leading-none"
                    title="Add row"
                  >
                    +
                  </button>
                </th>
                {COLS.map(([label, w]) => (
                  <th key={label} style={{ width: w, minWidth: w }} className="p-2 font-medium text-gray-600 text-center">
                    {label}
                  </th>
                ))}
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const c = calcRow(r);
                return (
                  <tr key={r.id} className="border-t border-gray-100 align-middle">
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => addRow(r.id)}
                        className="w-6 h-6 rounded border border-gray-300 text-gray-600 hover:bg-gray-50"
                        title="Insert row below"
                      >
                        +
                      </button>
                    </td>
                    <td className="p-1 text-center text-gray-500">{idx + 1}</td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls + " text-left"} value={r.productCode} />
                    </td>
                    <td className="p-1">
                      <select className={cellCls} value={r.itemId} onChange={(e) => pickProduct(r.id, e.target.value)}>
                        <option value=""></option>
                        {products.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-1">
                      <select className={cellCls} value={r.warehouse} onChange={(e) => patchRow(r.id, { warehouse: e.target.value })}>
                        <option value=""></option>
                        {stores.map((s) => (
                          <option key={s._id} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls} value={fmt(r.stockAvailable)} />
                    </td>
                    <td className="p-1">
                      <input type="number" min="0" className={cellCls + " text-right"} value={r.qty} onChange={(e) => patchRow(r.id, { qty: e.target.value })} />
                    </td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls + " text-left"} value={r.unit} />
                    </td>
                    <td className="p-1">
                      <input type="number" min="0" className={cellCls + " text-right"} value={r.rate} onChange={(e) => patchRow(r.id, { rate: e.target.value })} />
                    </td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls} value={fmt(c.amount)} />
                    </td>
                    <td className="p-1">
                      <input type="number" min="0" max="100" className={cellCls + " text-right"} value={r.discountPct} onChange={(e) => patchRow(r.id, { discountPct: e.target.value })} />
                    </td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls} value={fmt(c.discountAmount)} />
                    </td>
                    <td className="p-1">
                      <input type="number" min="0" max="100" className={cellCls + " text-right"} value={r.taxPct} onChange={(e) => patchRow(r.id, { taxPct: e.target.value })} />
                    </td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls} value={fmt(c.taxAmount)} />
                    </td>
                    <td className="p-1">
                      <input readOnly className={cellRoCls} value={fmt(c.net)} />
                    </td>
                    <td className="p-1 text-center">
                      <button type="button" onClick={() => removeRow(r.id)} className="text-gray-400 hover:text-ledger-accent2" title="Remove row">
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 max-w-4xl ml-auto">
          <div>
            <Lbl>Total Quantity</Lbl>
            <input readOnly className={roCls} value={fmt(totals.qty)} />
          </div>
          <div>
            <Lbl>Total Amount</Lbl>
            <input readOnly className={roCls} value={fmt(totals.amount)} />
          </div>
          <div>
            <Lbl>Total Discount</Lbl>
            <input readOnly className={roCls} value={fmt(totals.discount)} />
          </div>
          <div>
            <Lbl>Total Tax</Lbl>
            <input readOnly className={roCls} value={fmt(totals.tax)} />
          </div>
          <div className="md:col-start-3">
            <Lbl>Cartage Amount</Lbl>
            <input
              type="number"
              min="0"
              className={inputCls + " text-right"}
              value={cartage}
              onChange={(e) => setCartage(e.target.value)}
            />
          </div>
          <div>
            <Lbl>Total Net</Lbl>
            <input readOnly className={roCls} value={fmt(totals.net)} />
          </div>
        </div>
      </form>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl text-ledger-ink">Purchase Invoice</h1>
          <p className="text-xs text-gray-500 mt-1">
            <span className="text-cyan-700">Home</span> / <span className="text-cyan-700">Inventory</span> /{" "}
            <span className="text-cyan-700">Purchase Invoice</span>
          </p>
        </div>
        <button
          onClick={openAdd}
          className="bg-ledger-accent text-white text-lg leading-none w-9 h-9 rounded hover:opacity-90"
          title="New Purchase Invoice"
        >
          +
        </button>
      </div>

      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}

      <div className="bg-white border border-ledger-line rounded-md overflow-x-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="bg-ledger-bg text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Document No.</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Supplier</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium text-right">Total Net</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
            ) : list.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No purchase invoices yet.</td></tr>
            ) : (
              list.map((inv) => (
                <tr key={inv._id} className="border-t border-ledger-line">
                  <td className="px-4 py-3 font-mono">{inv.number}</td>
                  <td className="px-4 py-3 text-gray-600">{new Date(inv.date).toLocaleDateString("en-PK")}</td>
                  <td className="px-4 py-3">{inv.supplier?.name}</td>
                  <td className="px-4 py-3">{inv.type}</td>
                  <td className="px-4 py-3 text-right font-mono">{fmt(inv.totalNet)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button onClick={() => openEdit(inv._id)} className="text-ledger-accent hover:underline mr-3 text-xs">Edit</button>
                    <button onClick={() => handleDelete(inv._id)} className="text-ledger-accent2 hover:underline text-xs">Delete</button>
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
