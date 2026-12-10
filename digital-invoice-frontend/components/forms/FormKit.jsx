"use client";

import Link from "next/link";

export const inputCls =
  "w-full border border-gray-300 bg-white rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent";
export const roCls = "w-full border border-gray-200 bg-gray-100 rounded px-3 py-2 text-sm text-right text-gray-600";
export const cellCls =
  "w-full border border-gray-300 bg-white rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ledger-accent";
export const cellRoCls = "w-full border border-gray-200 bg-gray-100 rounded px-1.5 py-1 text-xs text-right text-gray-600";

export function Lbl({ children, req }) {
  return (
    <span className="block text-xs font-semibold text-gray-700 mb-1">
      {req && <span className="text-rose-600">* </span>}
      {children}
    </span>
  );
}

// Title + breadcrumb on the left, Cancel / Save on the right.
export function FormHeader({ title, crumbs, onCancel, saving }) {
  return (
    <div className="flex items-start justify-between border-b border-gray-300 pb-3 mb-5 no-print">
      <div>
        <h1 className="text-xl text-ledger-ink">{title}</h1>
        <p className="text-xs text-gray-500 mt-1">
          {crumbs.map((c, i) => (
            <span key={c.label}>
              {i > 0 && <span className="mx-1">/</span>}
              {c.href ? (
                <Link href={c.href} className="text-cyan-700 hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span className="text-cyan-700">{c.label}</span>
              )}
            </span>
          ))}
        </p>
      </div>
      <FormButtons onCancel={onCancel} saving={saving} />
    </div>
  );
}

export function FormButtons({ onCancel, saving }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onCancel} className="text-sm px-3 py-2 border border-gray-300 rounded hover:bg-gray-50">
        &#8634; Cancel
      </button>
      <button
        type="submit"
        disabled={saving}
        className="text-sm px-4 py-2 rounded bg-ledger-accent text-white hover:opacity-90 disabled:opacity-60"
      >
        &#128190; {saving ? "Saving…" : "Save"}
      </button>
    </div>
  );
}
