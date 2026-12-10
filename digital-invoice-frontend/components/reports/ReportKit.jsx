"use client";

import Link from "next/link";
import { inputCls, Lbl } from "@/components/forms/FormKit";

export const money = (v) =>
  (Number(v) || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ReportHeader({ title, onExcel, onPdf, disabled }) {
  return (
    <div className="flex items-start justify-between border-b border-gray-300 pb-3 mb-5 no-print flex-wrap gap-3">
      <div>
        <h1 className="text-xl text-ledger-ink">{title}</h1>
        <p className="text-xs text-gray-500 mt-1">
          <Link href="/dashboard" className="text-cyan-700 hover:underline">Home</Link> /{" "}
          <span className="text-cyan-700">Reports</span> / <span className="text-cyan-700">{title}</span>
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button disabled={disabled} onClick={onExcel} className="text-sm px-3 py-2 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50">
          Export Excel
        </button>
        <button disabled={disabled} onClick={onPdf} className="text-sm px-3 py-2 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50">
          Export PDF
        </button>
        <button onClick={() => window.print()} className="text-sm px-3 py-2 border border-gray-300 rounded hover:bg-gray-50">
          Print
        </button>
      </div>
    </div>
  );
}

export function DateFilters({ from, to, setFrom, setTo, onShow, children }) {
  return (
    <div className="flex items-end gap-4 flex-wrap mb-5 no-print">
      {children}
      <div>
        <Lbl>From Date</Lbl>
        <input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />
      </div>
      <div>
        <Lbl>To Date</Lbl>
        <input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <button onClick={onShow} className="px-5 py-2 text-sm rounded bg-ledger-accent text-white hover:opacity-90">
        Show
      </button>
    </div>
  );
}

/**
 * columns: [{ key, label, num?: bool }]   (num => right aligned, 2-decimals)
 * footer:  object keyed by column key (optional)
 */
export function ReportTable({ columns, rows, footer, loading, empty = "No data. Choose filters and press Show." }) {
  return (
    <div id="report-sheet" className="bg-white border border-ledger-line rounded-md overflow-x-auto">
      <table className="w-full text-sm min-w-[700px]">
        <thead className="bg-ledger-bg text-left">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`px-4 py-3 font-medium whitespace-nowrap ${c.num ? "text-right" : ""}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={columns.length} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="px-4 py-6 text-center text-gray-400">{empty}</td></tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i} className="border-t border-ledger-line">
                {columns.map((c) => (
                  <td key={c.key} className={`px-4 py-2.5 ${c.num ? "text-right font-mono" : ""}`}>
                    {c.num ? money(r[c.key]) : r[c.key] ?? ""}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {footer && rows.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-ledger-ink font-medium bg-gray-50">
              {columns.map((c, i) => (
                <td key={c.key} className={`px-4 py-3 ${c.num ? "text-right font-mono" : ""}`}>
                  {footer[c.key] !== undefined ? (c.num ? money(footer[c.key]) : footer[c.key]) : i === 0 ? "Total" : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

const cell = (c, v) => (c.num ? Number(v) || 0 : v ?? "");

export async function exportExcel(name, columns, rows, footer) {
  const { utils, writeFile } = await import("xlsx");
  const data = rows.map((r) => Object.fromEntries(columns.map((c) => [c.label, cell(c, r[c.key])])));
  if (footer) {
    data.push(Object.fromEntries(columns.map((c, i) => [c.label, footer[c.key] !== undefined ? cell(c, footer[c.key]) : i === 0 ? "Total" : ""])));
  }
  const wb = utils.book_new();
  utils.book_append_sheet(wb, utils.json_to_sheet(data), name.slice(0, 31));
  writeFile(wb, `${name.replace(/\s+/g, "_")}.xlsx`);
}

export async function exportPdf(name, columns, rows, footer, subtitle = "") {
  const { default: jsPDF } = await import("jspdf");
  await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: columns.length > 6 ? "landscape" : "portrait" });
  doc.setFontSize(14);
  doc.text(name, 14, 15);
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`${subtitle ? subtitle + "  ·  " : ""}Created by Soft Technix  ·  ${new Date().toLocaleDateString("en-PK")}`, 14, 21);
  const fmt = (c, v) => (c.num ? money(v) : String(v ?? ""));
  doc.autoTable({
    startY: 26,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => fmt(c, r[c.key]))),
    foot: footer
      ? [columns.map((c, i) => (footer[c.key] !== undefined ? fmt(c, footer[c.key]) : i === 0 ? "Total" : ""))]
      : undefined,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [124, 58, 237] },
    footStyles: { fillColor: [245, 245, 240], textColor: 20, fontStyle: "bold" },
    columnStyles: Object.fromEntries(columns.map((c, i) => [i, { halign: c.num ? "right" : "left" }])),
  });
  doc.save(`${name.replace(/\s+/g, "_")}.pdf`);
}

export const sumBy = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
