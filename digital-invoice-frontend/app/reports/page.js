"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { apiFetch } from "@/lib/api";

const FIELD_OPTIONS = [
  { key: "", label: "Select Filter" },
  { key: "customer", label: "Customer" },
  { key: "status", label: "Status" },
  { key: "number", label: "Invoice #" },
  { key: "total", label: "Amount" },
];

const OPERATORS_BY_FIELD = {
  customer: ["Contains", "Equals"],
  status: ["Equals"],
  number: ["Contains", "Equals"],
  total: ["Greater Than", "Less Than", "Equals"],
};

const currencyFmt = (n) => "Rs " + (Number(n) || 0).toLocaleString("en-PK");

function emptyFilterRow() {
  return { field: "", operator: "", value: "" };
}

export default function ReportsPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState([emptyFilterRow(), emptyFilterRow(), emptyFilterRow()]);

  useEffect(() => {
    apiFetch("/api/invoices")
      .then(setInvoices)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const updateFilter = (i, patch) => {
    setFilters((prev) => prev.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  };

  const filtered = invoices.filter((inv) => {
    return filters.every((f) => {
      if (!f.field || !f.operator || f.value === "") return true;
      const raw = f.field === "customer" ? inv.client?.name || "" : inv[f.field];
      if (f.field === "total") {
        const n = Number(raw) || 0;
        const v = Number(f.value) || 0;
        if (f.operator === "Greater Than") return n > v;
        if (f.operator === "Less Than") return n < v;
        return n === v;
      }
      const str = String(raw || "").toLowerCase();
      const v = f.value.toLowerCase();
      return f.operator === "Contains" ? str.includes(v) : str === v;
    });
  });

  const totalFiltered = filtered.reduce((sum, inv) => sum + (inv.total || 0), 0);

  const exportRows = () =>
    filtered.map((inv) => ({
      Voucher: inv.number,
      Date: new Date(inv.date).toLocaleDateString("en-PK"),
      Customer: inv.client?.name || "",
      Status: inv.status,
      Amount: inv.total || 0,
    }));

  const handleExportExcel = async () => {
    const { utils, writeFile } = await import("xlsx");
    const sheet = utils.json_to_sheet(exportRows());
    const wb = utils.book_new();
    utils.book_append_sheet(wb, sheet, "Report");
    writeFile(wb, "Digital_Invoicing_Report.xlsx");
  };

  const handleExportPdf = async () => {
    const { default: jsPDF } = await import("jspdf");
    await import("jspdf-autotable");
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("Digital Invoicing Report", 14, 15);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Created by Soft Technix  ·  ${new Date().toLocaleDateString("en-PK")}`, 14, 21);
    doc.autoTable({
      startY: 26,
      head: [["Voucher", "Date", "Customer", "Status", "Amount"]],
      body: exportRows().map((r) => [r.Voucher, r.Date, r.Customer, r.Status, currencyFmt(r.Amount)]),
      foot: [["", "", "", "Total", currencyFmt(totalFiltered)]],
      styles: { fontSize: 8 },
      headStyles: { fillColor: [124, 58, 237] },
      footStyles: { fillColor: [245, 245, 240], textColor: 20, fontStyle: "bold" },
    });
    doc.save("Digital_Invoicing_Report.pdf");
  };

  return (
    <AppShell>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h1 className="text-xl font-serif text-ledger-ink">Digital Invoicing Report</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="text-sm px-3 py-2 border border-ledger-line rounded-md hover:bg-ledger-bg transition"
          >
            Export Excel
          </button>
          <button
            onClick={handleExportPdf}
            className="text-sm px-3 py-2 border border-ledger-line rounded-md hover:bg-ledger-bg transition"
          >
            Export PDF
          </button>
        </div>
      </div>

      <div className="bg-white border border-ledger-line rounded-md p-5 mb-6">
        <div className="grid md:grid-cols-2 gap-x-8 gap-y-4">
          {filters.map((f, i) => (
            <div key={i} className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-gray-500 mb-1">Filter {String(i + 1).padStart(2, "0")}</p>
                <select
                  className="w-full border border-ledger-line rounded-md px-2 py-1.5 text-sm"
                  value={f.field}
                  onChange={(e) => updateFilter(i, { field: e.target.value, operator: "", value: "" })}
                >
                  {FIELD_OPTIONS.map((o) => (
                    <option key={o.key} value={o.key}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">Operator {String(i + 1).padStart(2, "0")}</p>
                <select
                  className="w-full border border-ledger-line rounded-md px-2 py-1.5 text-sm mb-1"
                  value={f.operator}
                  onChange={(e) => updateFilter(i, { operator: e.target.value })}
                  disabled={!f.field}
                >
                  <option value="">Select Operator</option>
                  {(OPERATORS_BY_FIELD[f.field] || []).map((op) => (
                    <option key={op}>{op}</option>
                  ))}
                </select>
                <input
                  className="w-full border border-ledger-line rounded-md px-2 py-1 text-sm"
                  placeholder="Value"
                  value={f.value}
                  onChange={(e) => updateFilter(i, { value: e.target.value })}
                  disabled={!f.operator}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-ledger-accent2 mb-3">{error}</p>}

      <div className="bg-white border border-ledger-line rounded-md overflow-x-auto">
        <table className="w-full text-sm min-w-[700px]">
          <thead className="bg-ledger-bg text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Voucher</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">No invoices match.</td></tr>
            ) : (
              filtered.map((inv) => (
                <tr key={inv._id} className="border-t border-ledger-line">
                  <td className="px-4 py-3 font-mono">{inv.number}</td>
                  <td className="px-4 py-3 text-gray-600">{new Date(inv.date).toLocaleDateString("en-PK")}</td>
                  <td className="px-4 py-3">{inv.client?.name}</td>
                  <td className="px-4 py-3 capitalize">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-ledger-bg border border-ledger-line">{inv.status}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono">{currencyFmt(inv.total)}</td>
                </tr>
              ))
            )}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-ledger-ink font-medium">
                <td className="px-4 py-3" colSpan={4}>Total</td>
                <td className="px-4 py-3 text-right font-mono">{currencyFmt(totalFiltered)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </AppShell>
  );
}
