"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import { API_URL, apiFetch } from "@/lib/api";

/* ------------------------------------------------------------------ */
/* Constants & helpers                                                 */
/* ------------------------------------------------------------------ */

const SALE_TAX_TYPES = [
  "Goods at standard rate (default)",
  "Goods at Reduced Rate",
  "Goods at zero-rate",
  "Petroleum Products",
  "Electricity Supply to Retailers",
  "SIM",
  "Gas to CNG stations",
  "Mobile Phones",
  "Processing/Conversion of Goods",
  "3rd Schedule Goods",
  "Goods (FED in ST Mode)",
  "Services (FED in ST Mode)",
  "Services",
  "Exempt goods",
  "DTRE goods",
  "Cotton ginners",
  "Electric Vehicle",
  "Cement /Concrete Block",
  "Telecommunication services",
  "Steel melting and re-rolling",
  "Ship breaking",
  "Potassium Chlorate",
  "CNG Sales",
  "Toll Manufacturing",
  "Non-Adjustable Supplies",
  "Goods as per SRO.297(|)/2023",
];

const DEFAULT_SALE_TAX_TYPE = SALE_TAX_TYPES[0];

const PK_PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad",
  "Gilgit-Baltistan",
  "Azad Kashmir",
];

// Fixed FBR unit-of-measure list (matches the values IRIS accepts).
const UOM_OPTIONS = [
  "Numbers, pieces, units",
  "KG",
  "MT",
  "Bill of lading",
  "SET",
  "Liter",
  "Meter",
  "Dozen",
  "Pack",
  "Carton",
  "Square Meter",
];

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round(num(v) * 100) / 100;
const fix2 = (v) =>
  num(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const money = (v) =>
  "Rs " + num(v).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const rateMoney = (v) =>
  "Rs " + num(v).toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const todayISO = () => new Date().toISOString().slice(0, 10);
const isoDate = (d) => (d ? String(d).slice(0, 10) : "");
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const emptyRow = (saleType = DEFAULT_SALE_TAX_TYPE) => ({
  id: uid(),
  itemId: "",
  productCode: "",
  productName: "",
  hsCode: "",
  desc: "",
  warehouse: "",
  stockAvailable: 0,
  qty: "1",
  uom: "",
  amount: "",
  rate: "0",
  retailValue: "",
  saleType,
  sroId: "",
  sroItemNo: "",
  discountPct: "",
  taxRatePct: "",
  whtAmount: "",
  extraTax: "",
  fedPayable: "",
  furtherTaxPct: "",
});

// Item-level maths (the backend uses the same formulas when it saves).
function calcRow(r) {
  const qty = num(r.qty);
  const amount = r2(num(r.amount));
  const discountAmount = r2((amount * num(r.discountPct)) / 100);
  const gross = r2(amount - discountAmount);
  const taxBase = num(r.retailValue) > 0 ? num(r.retailValue) * qty : gross;
  const taxAmount = r2((taxBase * num(r.taxRatePct)) / 100);
  const furtherTaxAmount = r2((gross * num(r.furtherTaxPct)) / 100);
  const netAmount = r2(gross + taxAmount + furtherTaxAmount + num(r.extraTax) + num(r.fedPayable));
  return { amount, discountAmount, gross, taxAmount, furtherTaxAmount, netAmount };
}

/* ------------------------------------------------------------------ */
/* Root: list -> view -> form                                          */
/* ------------------------------------------------------------------ */

export default function InvoiceGenerator() {
  const [screen, setScreen] = useState({ name: "list" }); // list | view | form

  if (screen.name === "form") {
    return (
      <InvoiceForm
        invoice={screen.invoice}
        onCancel={() =>
          setScreen(screen.invoice ? { name: "view", id: screen.invoice._id } : { name: "list" })
        }
        onSaved={(saved) => setScreen({ name: "view", id: saved._id })}
      />
    );
  }

  if (screen.name === "view") {
    return (
      <InvoiceView
        id={screen.id}
        onBack={() => setScreen({ name: "list" })}
        onEdit={(inv) => setScreen({ name: "form", invoice: inv })}
      />
    );
  }

  return (
    <InvoiceList
      onNew={() => setScreen({ name: "form", invoice: null })}
      onOpen={(id) => setScreen({ name: "view", id })}
    />
  );
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

function InvoiceList({ onNew, onOpen }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    apiFetch("/api/invoices")
      .then(setRows)
      .catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) =>
      [r.number, r.manualRefNo, r.client?.name, r.saleTaxType].some((v) =>
        String(v || "").toLowerCase().includes(s)
      )
    );
  }, [rows, q]);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <p className="text-xs tracking-wide text-ledger-accent font-mono">digital invoice</p>
          <h1 className="text-2xl font-serif text-ledger-ink mt-1">Digital Invoicing</h1>
        </div>
        <div className="flex items-center gap-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search…"
            className="border border-ledger-line bg-white rounded-md px-3 py-2 text-sm w-56 focus:outline-none focus:ring-1 focus:ring-ledger-accent"
          />
          <button
            onClick={onNew}
            title="New invoice"
            aria-label="New invoice"
            className="w-10 h-10 rounded-full bg-ledger-accent text-white text-2xl leading-none flex items-center justify-center hover:bg-ledger-accentDark"
          >
            +
          </button>
        </div>
      </div>

      <div className="bg-white border border-ledger-line rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500 border-b border-ledger-line">
              <th className="px-4 py-3 font-medium">Invoice No.</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              <th className="px-4 py-3 font-medium">Sale Tax Type</th>
              <th className="px-4 py-3 font-medium text-right">Total Amount</th>
              <th className="px-4 py-3 font-medium">FBR</th>
            </tr>
          </thead>
          <tbody>
            {error && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-ledger-accent2">
                  {error}
                </td>
              </tr>
            )}
            {!error && rows === null && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                  Loading…
                </td>
              </tr>
            )}
            {!error && rows && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  
                  No invoices found. Click + above to create a new invoice.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr
                key={r._id}
                onClick={() => onOpen(r._id)}
                className="border-b border-ledger-line last:border-0 hover:bg-ledger-bg cursor-pointer"
              >
                <td className="px-4 py-3 font-medium">{r.number}</td>
                <td className="px-4 py-3">{isoDate(r.date)}</td>
                <td className="px-4 py-3">{r.client?.name}</td>
                <td className="px-4 py-3 text-gray-600">{r.saleTaxType || DEFAULT_SALE_TAX_TYPE}</td>
                <td className="px-4 py-3 text-right font-mono">{money(r.total)}</td>
                <td className="px-4 py-3">
                  <FbrBadge status={r.fbr?.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FbrBadge({ status }) {
  const map = {
    submitted: ["Submitted", "bg-emerald-50 text-emerald-700"],
    failed: ["Failed", "bg-rose-50 text-rose-700"],
    pending: ["Pending", "bg-amber-50 text-amber-700"],
  };
  const [label, cls] = map[status] || ["Not submitted", "bg-gray-100 text-gray-600"];
  return <span className={`text-xs px-2 py-0.5 rounded-full ${cls}`}>{label}</span>;
}

/* ------------------------------------------------------------------ */
/* View (read-only invoice document)                                   */
/* ------------------------------------------------------------------ */

function InvoiceView({ id, onBack, onEdit }) {
  const [inv, setInv] = useState(null);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [fbrBusy, setFbrBusy] = useState(false);
  const [fbrError, setFbrError] = useState(null); // { error, missingFields }
  const sheetRef = useRef(null);

  useEffect(() => {
    apiFetch(`/api/invoices/${id}`)
      .then(setInv)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="max-w-3xl mx-auto">
        <button onClick={onBack} className="text-sm text-ledger-accent hover:underline mb-4">
          ← Back
        </button>
        <p className="text-ledger-accent2">{error}</p>
      </div>
    );
  }
  if (!inv) return <p className="text-gray-500">Loading…</p>;

  const submitted = inv.fbr?.status === "submitted";

  const handleEdit = () => {
    if (
      submitted &&
      !confirm("This invoice has already been submitted to FBR. Editing it will not change the FBR record. Continue?")
    )
      return;
    onEdit(inv);
  };

  const handleDelete = async () => {
    if (!confirm(`Delete invoice ${inv.number}?`)) return;
    try {
      await apiFetch(`/api/invoices/${inv._id}`, { method: "DELETE" });
      onBack();
    } catch (e) {
      alert(e.message);
    }
  };

  const handleCancel = async () => {
    const reason = prompt(`Cancel invoice ${inv.number}? Enter a reason (optional):`);
    if (reason === null) return;
    try {
      const res = await apiFetch(`/api/invoices/${inv._id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setInv(res);
      alert("Invoice cancelled. Stock has been added back.");
    } catch (e) {
      alert(e.message);
    }
  };

  const handleCreditNote = async () => {
    if (!confirm(`Create a full credit note for invoice ${inv.number}? Stock will be returned.`)) return;
    try {
      const cn = await apiFetch(`/api/invoices/${inv._id}/credit-note`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      alert(`Credit note ${cn.number} created (draft). Now press "Submit to FBR" on it.`);
    } catch (e) {
      alert(e.message);
    }
  };

  const handleSubmitFbr = async () => {
    setFbrBusy(true);
    setFbrError(null);
    try {
      const res = await fetch(`${API_URL}/api/invoices/${inv._id}/fbr-submit`, {
        method: "POST",
        credentials: "include",
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        setFbrError({ error: result.error || "FBR submission failed.", missingFields: result.missingFields || [] });
        if (result.data) setInv(result.data);
        return;
      }
      setInv(result.data);
    } catch (e) {
      setFbrError({ error: e.message, missingFields: [] });
    } finally {
      setFbrBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import("jspdf"),
        import("html2canvas"),
      ]);
      const canvas = await html2canvas(sheetRef.current, { scale: 2, backgroundColor: "#ffffff" });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pageWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;
      pdf.addImage(imgData, "PNG", 0, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, pageWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      pdf.save(`${inv.number || "invoice"}.pdf`);
    } finally {
      setExporting(false);
    }
  };

  const biz = inv.business || {};
  const cl = inv.client || {};
  const totals = [
    ["Item Amount", inv.subtotal, true],
    ["Item Discount", inv.discountAmount],
    ["Item Tax", inv.taxAmount],
    ["Further Tax", inv.furtherTaxTotal],
    ["Extra Tax", inv.extraTaxTotal],
    ["FED Payable", inv.fedTotal],
    ["Sales Tax Withheld At Source", inv.whtTotal],
    ["Item Total", inv.itemTotal, true],
    ["Other Charges", inv.otherChargesAmount],
    ["Net Amount", inv.netAmount, true],
    ["236 GH Amount", inv.gh236Amount],
  ].filter(([, v, always]) => always || num(v) !== 0);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="no-print flex flex-wrap items-center gap-2 mb-5">
        <button onClick={onBack} className="text-sm text-ledger-accent hover:underline mr-auto">
          ← All invoices
        </button>
        <button onClick={handleEdit} className="btn-sm">Edit</button>
        <button onClick={handleDownloadPdf} disabled={exporting} className="btn-sm">
          {exporting ? "Preparing…" : "Download PDF"}
        </button>
        <button onClick={() => window.print()} className="btn-sm">Print</button>
        {!submitted && inv.status !== "cancelled" && (
          <button onClick={handleSubmitFbr} disabled={fbrBusy} className="btn-sm">
            {fbrBusy ? "Submitting…" : "Submit to FBR"}
          </button>
        )}
        {submitted && inv.invoiceType !== "Debit Note" && inv.status !== "cancelled" && (
          <button onClick={handleCreditNote} className="btn-sm">Credit Note</button>
        )}
        {inv.status !== "cancelled" && (
          <button onClick={handleCancel} className="btn-sm">Cancel Invoice</button>
        )}
        <button onClick={handleDelete} className="btn-sm text-ledger-accent2">Delete</button>
      </div>

      {fbrError && (
        <div className="no-print mb-4 border border-rose-200 bg-rose-50 text-rose-700 rounded-md p-3 text-sm">
          <p className="font-medium">{fbrError.error}</p>
          {fbrError.missingFields.length > 0 && (
            <ul className="list-disc ml-5 mt-1">
              {fbrError.missingFields.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div
        id="invoice-sheet"
        ref={sheetRef}
        className="bg-white text-ledger-ink shadow-sm border border-ledger-line w-full mx-auto p-10 font-sans"
      >
        <div className="flex justify-between items-start border-b-2 border-ledger-ink pb-6 mb-6">
          <div>
            <h2 className="text-3xl font-serif tracking-tight">{biz.name}</h2>
            <p className="text-sm text-gray-600 mt-1 whitespace-pre-line">{biz.address}</p>
            <p className="text-sm text-gray-600">{[biz.phone, biz.email].filter(Boolean).join("  ·  ")}</p>
            {biz.ntn && <p className="text-sm text-gray-600">NTN: {biz.ntn}</p>}
          </div>
          <div className="text-right">
            <p className="font-mono text-xs tracking-widest text-ledger-accent2">INVOICE</p>
            <p className="text-xl font-serif mt-1">{inv.number}</p>
            {inv.manualRefNo && <p className="text-xs text-gray-500 mt-1">Ref: {inv.manualRefNo}</p>}
            {inv.poNo1 && <p className="text-xs text-gray-500">PO: {inv.poNo1}</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-8 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Bill to</p>
            <p className="font-medium">{cl.name}</p>
            {cl.address && <p className="text-gray-600 whitespace-pre-line">{cl.address}</p>}
            {cl.phone && <p className="text-gray-600">Mobile: {cl.phone}</p>}
            {cl.ntn && <p className="text-gray-600">NTN: {cl.ntn}</p>}
            {cl.cnic && <p className="text-gray-600">CNIC: {cl.cnic}</p>}
            {cl.province && <p className="text-gray-600">{cl.province}</p>}
          </div>
          <div className="text-right">
            <p>
              <span className="text-gray-500">Date: </span>
              {isoDate(inv.date)}
            </p>
            <p>
              <span className="text-gray-500">Due: </span>
              {isoDate(inv.dueDate)}
            </p>
            <p className="text-xs text-gray-500 mt-2">{inv.saleTaxType || DEFAULT_SALE_TAX_TYPE}</p>
          </div>
        </div>

        <div className="overflow-x-auto mb-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-ledger-ink">
                <th className="pb-2 pr-2 font-medium">#</th>
                <th className="pb-2 pr-2 font-medium">Item / Description</th>
                <th className="pb-2 pr-2 font-medium">HS Code</th>
                <th className="pb-2 pr-2 font-medium text-right">Qty</th>
                <th className="pb-2 pr-2 font-medium">Unit</th>
                <th className="pb-2 pr-2 font-medium text-right">Rate</th>
                <th className="pb-2 pr-2 font-medium text-right">Amount</th>
                <th className="pb-2 pr-2 font-medium text-right">Discount</th>
                <th className="pb-2 pr-2 font-medium text-right">Tax %</th>
                <th className="pb-2 pr-2 font-medium text-right">Tax Amt</th>
                <th className="pb-2 font-medium text-right">Net Amount</th>
              </tr>
            </thead>
            <tbody>
              {(inv.items || []).map((it, i) => (
                <tr key={i} className="border-b border-gray-100 align-top">
                  <td className="py-2 pr-2 text-gray-500">{i + 1}</td>
                  <td className="py-2 pr-2">
                    <p className="font-medium">{it.productName || it.desc}</p>
                    {it.productName && it.desc && it.desc !== it.productName && <p className="text-xs text-gray-500">{it.desc}</p>}
                    {it.saleType && it.saleType !== inv.saleTaxType && (
                      <p className="text-xs text-gray-400">{it.saleType}</p>
                    )}
                  </td>
                  <td className="py-2 pr-2 text-xs">{it.hsCode}</td>
                  <td className="py-2 pr-2 text-right">{it.qty}</td>
                  <td className="py-2 pr-2 text-xs">{it.uom}</td>
                  <td className="py-2 pr-2 text-right font-mono">{rateMoney(it.rate)}</td>
                  <td className="py-2 pr-2 text-right font-mono">{money(it.amount)}</td>
                  <td className="py-2 pr-2 text-right font-mono">{money(it.discountAmount)}</td>
                  <td className="py-2 pr-2 text-right">{it.taxRatePct ?? 0}%</td>
                  <td className="py-2 pr-2 text-right font-mono">{money(it.taxAmount)}</td>
                  <td className="py-2 text-right font-mono">{money(it.netAmount ?? it.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mb-6">
          <div className="w-72 text-sm space-y-1.5">
            {totals.map(([label, v, strong]) => (
              <div key={label} className={`flex justify-between ${strong ? "" : "text-gray-600"}`}>
                <span>{label}</span>
                <span className="font-mono">{money(v)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t-2 border-ledger-ink pt-2 mt-2 text-base font-semibold">
              <span>Total Amount</span>
              <span className="font-mono">{money(inv.total)}</span>
            </div>
            {num(inv.receivedAmount) > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Cash Received</span>
                <span className="font-mono">{money(inv.receivedAmount)}</span>
              </div>
            )}
          </div>
        </div>

        {inv.remarks && (
          <div className="border-t border-gray-200 pt-4 text-sm text-gray-600 whitespace-pre-line">
            {inv.remarks}
          </div>
        )}

        {submitted && (
          <div className="flex items-center justify-between border-t border-gray-200 mt-4 pt-4">
            <div className="text-xs text-gray-600">
              <p className="font-medium text-ledger-ink">FBR Reference: {inv.fbr.irn}</p>
              <p>Verify at fbr.gov.pk/online-invoice-verification</p>
            </div>
            {inv.fbr.qrCode && (
              <img
                src={inv.fbr.qrCode.startsWith("data:") ? inv.fbr.qrCode : `data:image/png;base64,${inv.fbr.qrCode}`}
                alt="FBR QR code"
                className="w-16 h-16"
              />
            )}
          </div>
        )}
      </div>

      <style jsx global>{`
        .btn-sm {
          border: 1px solid #e4e1f7;
          background: #fff;
          border-radius: 6px;
          padding: 6px 12px;
          font-size: 13px;
        }
        .btn-sm:hover {
          background: #f6f5fd;
        }
        .btn-sm:disabled {
          opacity: 0.6;
        }
      `}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form (create / edit) — layout follows the reference screen          */
/* ------------------------------------------------------------------ */

// [label, width in px] for the items grid, in reference order.
const COLS = [
  ["Product Code", 150],
  ["Product Description", 150],
  ["HSCode Description", 100],
  ["Description", 160],
  ["Ware House", 130],
  ["Stock Available", 80],
  ["Quantity / Electricity Units", 110],
  ["UoM", 140],
  ["Rate", 90],
  ["Value of Sales Excl. ST", 110],
  ["Value or Retail Price", 120],
  ["Sale Type", 210],
  ["SRO / Schedule No.", 110],
  ["Item Sr. No.", 110],
  ["Discount Percent", 80],
  ["Discount Amount", 100],
  ["Gross Amount", 100],
  ["Sale Tax Rate", 80],
  ["Sales Tax", 100],
  ["ST withheld at Source", 120],
  ["Extra Tax", 90],
  ["Fed Payable", 90],
  ["Further Tax Percent", 90],
  ["Further Tax", 100],
  ["Net Amount", 110],
];
const ADD_COL = 40;

const inputCls =
  "w-full border border-gray-300 bg-white rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ledger-accent";
const cellCls =
  "w-full border border-gray-300 bg-white rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-ledger-accent";
const roCls = "w-full border border-gray-200 bg-gray-100 rounded px-1.5 py-1 text-xs text-right text-gray-600";
const roBoxCls = "w-full border border-gray-200 bg-gray-100 rounded px-2 py-1.5 text-sm text-right text-gray-600";

function Lbl({ children, req }) {
  return (
    <span className="block text-xs font-semibold text-gray-700 mb-1">
      {req && <span className="text-rose-600">* </span>}
      {children}
    </span>
  );
}

function rowFromInvoiceItem(it, fallbackSaleType, invoiceTaxPct = 0, invoiceDiscountPct = 0) {
  const s = (v) => (v === null || v === undefined || v === 0 ? "" : String(v));
  return {
    id: uid(),
    itemId: it.itemId || "",
    productCode: it.productCode || "",
    productName: it.productName || "",
    hsCode: it.hsCode || "",
    desc: it.desc && it.desc !== it.productName ? it.desc : it.productName ? "" : it.desc || "",
    warehouse: it.warehouse || "",
    stockAvailable: it.stockAvailable || 0,
    qty: String(it.qty ?? 1),
    uom: it.uom || "",
    rate: String(it.rate ?? 0),
    amount: s(it.amount),
    retailValue: s(it.retailValue),
    saleType: it.saleType || fallbackSaleType,
    sroId: it.sroId || "",
    sroItemNo: it.sroItemNo || "",
    discountPct: s(it.discountPct || invoiceDiscountPct),
    taxRatePct: s(it.taxRatePct ?? invoiceTaxPct),
    whtAmount: s(it.whtAmount),
    extraTax: s(it.extraTax),
    fedPayable: s(it.fedPayable),
    furtherTaxPct: s(it.furtherTaxPct),
  };
}

function InvoiceForm({ invoice, onCancel, onSaved }) {
  const editing = Boolean(invoice);
  const cl = invoice?.client || {};

  const [h, setH] = useState({
    date: invoice ? isoDate(invoice.date) : todayISO(),
    manualRefNo: invoice?.manualRefNo || "",
    poNo: invoice?.poNo1 || "",
    customerId: "",
    customerName: cl.name || "",
    mobile: cl.phone || "",
    ntn: cl.ntn || "",
    cnic: cl.cnic || "",
    province: cl.province || "",
    invoiceType: invoice?.invoiceType || "Sale Invoice",
    saleTaxType: invoice?.saleTaxType || DEFAULT_SALE_TAX_TYPE,
    remarks: invoice?.remarks || "",
  });
  const [clientExtra, setClientExtra] = useState({
    address: cl.address || "",
    email: cl.email || "",
    registrationType: cl.registrationType || "",
  });
  const [business, setBusiness] = useState(
    invoice?.business || { name: "Your Business Name", address: "", phone: "", email: "", ntn: "", province: "" }
  );
  const [rows, setRows] = useState(() =>
    invoice?.items?.length
      ? invoice.items.map((it) => rowFromInvoiceItem(it, invoice.saleTaxType || DEFAULT_SALE_TAX_TYPE, invoice.taxPct, invoice.discountPct))
      : [emptyRow()]
  );
  const [otherCharges, setOtherCharges] = useState(invoice?.otherChargesAmount ? String(invoice.otherChargesAmount) : "");
  const [ghPct, setGhPct] = useState(invoice?.gh236Pct ? String(invoice.gh236Pct) : "");
  const [ghAmtOverride, setGhAmtOverride] = useState(
    invoice && !num(invoice.gh236Pct) && num(invoice.gh236Amount) ? String(invoice.gh236Amount) : null
  ); // null = derive from percent
  const [cash, setCash] = useState(invoice?.receivedAmount ? String(invoice.receivedAmount) : "");

  const [customers, setCustomers] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [stores, setStores] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/api/customers").then(setCustomers).catch(() => {});
    apiFetch("/api/inventory").then(setInventory).catch(() => {});
    apiFetch("/api/stores").then(setStores).catch(() => {});
    if (!editing) {
      apiFetch("/api/company")
        .then((list) => {
          const c = list?.[0];
          if (!c) return;
          setBusiness({
            name: c.name || "Your Business Name",
            address: [c.address, c.city, c.state, c.country].filter(Boolean).join(", "),
            phone: c.phone || c.mobile || "",
            email: c.email || "",
            ntn: c.cnicNtn || "",
            province: c.state || "",
          });
        })
        .catch(() => {});
    }
  }, [editing]);

  const setHead = (k, v) => setH((p) => ({ ...p, [k]: v }));

  const handleCustomer = (e) => {
    const val = e.target.value;
    const c = customers.find((x) => x._id === val);
    if (!c) {
      setH((p) => ({ ...p, customerId: "" }));
      return;
    }
    const idNo = c.cnicNtn || c.strn || "";
    const looksCnic = /^\d{13}$/.test(idNo.replace(/-/g, ""));
    setH((p) => ({
      ...p,
      customerId: val,
      customerName: c.name || "",
      mobile: c.mobile || c.phone || "",
      ntn: looksCnic ? "" : idNo,
      cnic: looksCnic ? idNo : "",
      province: c.state || p.province,
    }));
    setClientExtra({
      address: c.address || "",
      email: c.email || "",
      registrationType: c.status === "Registered" ? "Registered" : "Unregistered",
    });
  };

  // Header Sale Tax Type applies to every row; a row can still be changed afterwards.
  const handleHeaderSaleTax = (val) => {
    setHead("saleTaxType", val);
    setRows((prev) => prev.map((r) => ({ ...r, saleType: val })));
  };

  const updateRow = (id, patch) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const addRow = () => setRows((prev) => [...prev, emptyRow(h.saleTaxType)]);
  const removeRow = (id) => setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));

  const handleProduct = (rowId, itemId) => {
    const p = inventory.find((x) => x._id === itemId);
    if (!p) {
      updateRow(rowId, { itemId: "", productCode: "", stockAvailable: 0 });
      return;
    }
    updateRow(rowId, {
      itemId,
      productCode: p.barcode || "",
      productName: p.name || "",
      hsCode: p.hsCode || "",
      uom: p.uom || "",
      stockAvailable: p.stockBalance || 0,
    });
  };

  const calc = useMemo(() => rows.map(calcRow), [rows]);

  const totals = useMemo(() => {
    const t = { qty: 0, amount: 0, discount: 0, tax: 0, wht: 0, extra: 0, fed: 0, further: 0, net: 0 };
    rows.forEach((r, i) => {
      const c = calc[i];
      t.qty += num(r.qty);
      t.amount += c.amount;
      t.discount += c.discountAmount;
      t.tax += c.taxAmount;
      t.wht += num(r.whtAmount);
      t.extra += num(r.extraTax);
      t.fed += num(r.fedPayable);
      t.further += c.furtherTaxAmount;
      t.net += c.netAmount;
    });
    const itemTotal = r2(t.net);
    const netAmount = r2(itemTotal + num(otherCharges));
    const ghDerived = r2((netAmount * num(ghPct)) / 100);
    const ghAmount = ghAmtOverride !== null ? num(ghAmtOverride) : ghDerived;
    return { ...t, itemTotal, netAmount, ghDerived, ghAmount, total: r2(netAmount + ghAmount) };
  }, [rows, calc, otherCharges, ghPct, ghAmtOverride]);

  const handleSave = async () => {
    setError("");
    const used = rows.filter(
      (r) => r.itemId || r.productName.trim() || r.desc.trim() || num(r.qty) > 0 || num(r.rate) > 0
    );

    const registrationType =
      clientExtra.registrationType || (h.ntn.trim() ? "Registered" : "Unregistered");

    const payload = {
      date: h.date,
      manualRefNo: h.manualRefNo,
      poNo1: h.poNo,
      saleTaxType: h.saleTaxType,
      remarks: h.remarks,
      invoiceType: h.invoiceType,
      business,
      client: {
        name: h.customerName.trim(),
        address: clientExtra.address,
        phone: h.mobile,
        email: clientExtra.email,
        ntn: h.ntn,
        cnic: h.cnic,
        province: h.province,
        registrationType,
      },
      items: used.map((r) => ({
        itemId: r.itemId || undefined,
        productCode: r.productCode,
        productName: r.productName,
        hsCode: r.hsCode,
        desc: r.desc,
        warehouse: r.warehouse,
        stockAvailable: num(r.stockAvailable),
        qty: num(r.qty),
        uom: r.uom,
        rate: num(r.rate),
        amount: num(r.amount),
        retailValue: r.retailValue === "" ? null : num(r.retailValue),
        saleType: r.saleType,
        sroId: r.sroId,
        sroItemNo: r.sroItemNo,
        discountPct: num(r.discountPct),
        taxRatePct: r.taxRatePct === "" ? 0 : num(r.taxRatePct),
        whtAmount: num(r.whtAmount),
        extraTax: num(r.extraTax),
        fedPayable: num(r.fedPayable),
        furtherTaxPct: num(r.furtherTaxPct),
      })),
      otherChargesAmount: num(otherCharges),
      gh236Pct: num(ghPct),
      gh236Amount: totals.ghAmount,
      receivedAmount: num(cash),
      status: invoice?.status || "draft",
    };

    setSaving(true);
    try {
      const saved = await apiFetch(editing ? `/api/invoices/${invoice._id}` : "/api/invoices", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      onSaved(saved);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const tableWidth = COLS.reduce((s, [, w]) => s + w, 0) + ADD_COL * 2;
  const uomOptions = (cur) => (cur && !UOM_OPTIONS.includes(cur) ? [cur, ...UOM_OPTIONS] : UOM_OPTIONS);

  const Actions = () => (
    <div className="flex items-center gap-2">
      <button
        onClick={onCancel}
        className="border border-gray-300 bg-white rounded px-3 py-1.5 text-sm hover:bg-gray-50"
      >
        ↺ Cancel
      </button>
      <button
        onClick={handleSave}
        disabled={saving}
        className="bg-ledger-ink text-white rounded px-4 py-1.5 text-sm hover:opacity-90 disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save"}
      </button>
    </div>
  );

  return (
    <div className="max-w-[1500px] mx-auto bg-white border border-ledger-line rounded-lg p-5">
      <div className="flex items-center justify-between border-b border-gray-200 pb-3 mb-4">
        <h1 className="text-lg font-serif text-ledger-ink">{editing ? `Edit ${invoice.number}` : "New Invoice"}</h1>
        <Actions />
      </div>

      {error && (
        <div className="mb-4 border border-rose-200 bg-rose-50 text-rose-700 rounded-md px-3 py-2 text-sm">{error}</div>
      )}

      {/* Row 1 (FBR order) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 mb-3">
        <label>
          <Lbl>Buyer Registration No.</Lbl>
          <input
            className={inputCls}
            placeholder="NTN (7 digits) or CNIC (13 digits)"
            value={h.ntn || h.cnic}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9-]/g, "");
              const isCnic = v.replace(/-/g, "").length > 7;
              setH((p) => ({ ...p, ntn: isCnic ? "" : v, cnic: isCnic ? v : "" }));
            }}
          />
        </label>
        <label>
          <Lbl>Buyer Name</Lbl>
          <input className={inputCls} value={h.customerName} onChange={(e) => setHead("customerName", e.target.value)} />
        </label>
        <label>
          <Lbl>Buyer Type</Lbl>
          <select
            className={inputCls}
            value={clientExtra.registrationType || "Unregistered"}
            onChange={(e) => setClientExtra((p) => ({ ...p, registrationType: e.target.value }))}
          >
            <option value="Unregistered">Unregistered</option>
            <option value="Registered">Registered</option>
          </select>
        </label>
      </div>

      {/* Row 2 (FBR order) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 mb-3">
        <label>
          <Lbl>Invoice Type</Lbl>
          <select className={inputCls} value={h.invoiceType} onChange={(e) => setHead("invoiceType", e.target.value)}>
            <option value="Sale Invoice">Sale Invoice</option>
            <option value="Debit Note">Debit Note</option>
          </select>
        </label>
        <label>
          <Lbl>Invoice No.</Lbl>
          <input className={`${inputCls} bg-gray-100 text-gray-500`} value={editing ? invoice.number : "Auto"} disabled readOnly />
        </label>
        <label>
          <Lbl>Invoice Date</Lbl>
          <input type="date" className={inputCls} value={h.date} onChange={(e) => setHead("date", e.target.value)} />
        </label>
      </div>

      {/* Row 3 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 mb-3">
        <label>
          <Lbl>Sale Origination Province of Supplier</Lbl>
          <select
            className={inputCls}
            value={business.province || ""}
            onChange={(e) => setBusiness((b) => ({ ...b, province: e.target.value }))}
          >
            <option value=""></option>
            {(business.province && !PK_PROVINCES.includes(business.province)
              ? [business.province, ...PK_PROVINCES]
              : PK_PROVINCES
            ).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Lbl>Destination of Supply</Lbl>
          <select className={inputCls} value={h.province} onChange={(e) => setHead("province", e.target.value)}>
            <option value=""></option>
            {(h.province && !PK_PROVINCES.includes(h.province) ? [h.province, ...PK_PROVINCES] : PK_PROVINCES).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Lbl>Sale Type</Lbl>
          <select className={inputCls} value={h.saleTaxType} onChange={(e) => handleHeaderSaleTax(e.target.value)}>
            {SALE_TAX_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Row 4 (extra fields) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-x-6 gap-y-3 mb-3">
        <label>
          <Lbl>Customer</Lbl>
          <select className={inputCls} value={h.customerId} onChange={handleCustomer}>
            <option value=""></option>
            {customers.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Lbl>Mobile No.</Lbl>
          <input className={inputCls} value={h.mobile} onChange={(e) => setHead("mobile", e.target.value)} />
        </label>
        <label>
          <Lbl>Manual Ref. No.</Lbl>
          <input className={inputCls} value={h.manualRefNo} onChange={(e) => setHead("manualRefNo", e.target.value)} />
        </label>
        <label>
          <Lbl>Po No</Lbl>
          <input className={inputCls} value={h.poNo} onChange={(e) => setHead("poNo", e.target.value)} />
        </label>
      </div>

      {/* Row 5 */}
      <label className="block mb-4">
        <Lbl>Remarks</Lbl>
        <input className={inputCls} value={h.remarks} onChange={(e) => setHead("remarks", e.target.value)} />
      </label>

      {/* Items grid */}
      <div className="overflow-x-auto border border-gray-200 mb-6">
        <table className="text-xs" style={{ width: tableWidth, tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: ADD_COL }} />
            {COLS.map(([l, w]) => (
              <col key={l} style={{ width: w }} />
            ))}
            <col style={{ width: ADD_COL }} />
          </colgroup>
          <thead>
            <tr className="bg-gray-50 text-gray-600 border-b border-gray-200">
              <th className="p-1">
                <button
                  onClick={addRow}
                  title="Add row"
                  className="w-6 h-6 rounded bg-ledger-ink text-white text-base leading-none"
                >
                  +
                </button>
              </th>
              {COLS.map(([l]) => (
                <th key={l} className="p-1 font-medium text-center align-middle">
                  {l}
                </th>
              ))}
              <th className="p-1">
                <button
                  onClick={addRow}
                  title="Add row"
                  className="w-6 h-6 rounded bg-ledger-ink text-white text-base leading-none"
                >
                  +
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const c = calc[i];
              const set = (k) => (e) => updateRow(r.id, { [k]: e.target.value });
              return (
                <tr key={r.id} className="border-b border-gray-100 align-middle">
                  <td className="p-1 text-center">
                    <button
                      onClick={() => removeRow(r.id)}
                      title="Remove row"
                      className="text-gray-400 hover:text-rose-600"
                    >
                      ✕
                    </button>
                  </td>
                  <td className="p-1">
                    <select className={cellCls} value={r.itemId} onChange={(e) => handleProduct(r.id, e.target.value)}>
                      <option value=""></option>
                      {inventory.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.barcode ? `${p.barcode} - ${p.name}` : p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1">
                    <input className={cellCls} value={r.productName} onChange={set("productName")} />
                  </td>
                  <td className="p-1">
                    <input className={cellCls} value={r.hsCode} onChange={set("hsCode")} />
                  </td>
                  <td className="p-1">
                    <input className={cellCls} value={r.desc} onChange={set("desc")} />
                  </td>
                  <td className="p-1">
                    <select className={cellCls} value={r.warehouse} onChange={set("warehouse")}>
                      <option value=""></option>
                      {(r.warehouse && !stores.some((s) => s.name === r.warehouse)
                        ? [{ _id: "cur", name: r.warehouse }, ...stores]
                        : stores
                      ).map((s) => (
                        <option key={s._id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1">
                    <div className={roCls}>{r.itemId ? fix2(r.stockAvailable) : ""}</div>
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.qty} onChange={set("qty")} />
                  </td>
                  <td className="p-1">
                    <select className={cellCls} value={r.uom} onChange={set("uom")}>
                      <option value=""></option>
                      {uomOptions(r.uom).map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.rate} onChange={set("rate")} />
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.amount} onChange={set("amount")} />
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.retailValue} onChange={set("retailValue")} />
                  </td>
                  <td className="p-1">
                    <select className={cellCls} value={r.saleType} onChange={set("saleType")}>
                      {SALE_TAX_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1">
                    <input className={cellCls} value={r.sroId} onChange={set("sroId")} />
                  </td>
                  <td className="p-1">
                    <input className={cellCls} value={r.sroItemNo} onChange={set("sroItemNo")} />
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" max="100" step="any" className={`${cellCls} text-right`} value={r.discountPct} onChange={set("discountPct")} />
                  </td>
                  <td className="p-1">
                    <div className={roCls}>{fix2(c.discountAmount)}</div>
                  </td>
                  <td className="p-1">
                    <div className={roCls}>{fix2(c.gross)}</div>
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" max="100" step="any" className={`${cellCls} text-right`} value={r.taxRatePct} onChange={set("taxRatePct")} />
                  </td>
                  <td className="p-1">
                    <div className={roCls}>{fix2(c.taxAmount)}</div>
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.whtAmount} onChange={set("whtAmount")} />
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.extraTax} onChange={set("extraTax")} />
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" step="any" className={`${cellCls} text-right`} value={r.fedPayable} onChange={set("fedPayable")} />
                  </td>
                  <td className="p-1">
                    <input type="number" min="0" max="100" step="any" className={`${cellCls} text-right`} value={r.furtherTaxPct} onChange={set("furtherTaxPct")} />
                  </td>
                  <td className="p-1">
                    <div className={roCls}>{fix2(c.furtherTaxAmount)}</div>
                  </td>
                  <td className="p-1">
                    <div className={roCls}>{fix2(c.netAmount)}</div>
                  </td>
                  <td></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-x-6 gap-y-3">
        <div>
          <Lbl>Total Quantity</Lbl>
          <div className={roBoxCls}>{fix2(totals.qty)}</div>
        </div>
        <div>
          <Lbl>Value of Sales Excl. ST</Lbl>
          <div className={roBoxCls}>{fix2(totals.amount)}</div>
        </div>
        <div>
          <Lbl>Item Discount</Lbl>
          <div className={roBoxCls}>{fix2(totals.discount)}</div>
        </div>
        <div>
          <Lbl>Sales Tax</Lbl>
          <div className={roBoxCls}>{fix2(totals.tax)}</div>
        </div>

        <div>
          <Lbl>ST withheld at Source</Lbl>
          <div className={roBoxCls}>{fix2(totals.wht)}</div>
        </div>
        <div>
          <Lbl>Extra Tax</Lbl>
          <div className={roBoxCls}>{fix2(totals.extra)}</div>
        </div>
        <div>
          <Lbl>Fed Payable</Lbl>
          <div className={roBoxCls}>{fix2(totals.fed)}</div>
        </div>
        <div>
          <Lbl>Further Tax</Lbl>
          <div className={roBoxCls}>{fix2(totals.further)}</div>
        </div>

        <div>
          <Lbl>Total Value of Sales</Lbl>
          <div className={roBoxCls}>{fix2(totals.itemTotal)}</div>
        </div>
        <label>
          <Lbl>Other Charges</Lbl>
          <input
            type="number"
            min="0"
            step="any"
            placeholder="0"
            className={`${inputCls} text-right`}
            value={otherCharges}
            onChange={(e) => setOtherCharges(e.target.value)}
          />
        </label>
        <div className="hidden md:block" />
        <div className="hidden md:block" />

        <div className="hidden md:block" />
        <div className="hidden md:block" />
        <div className="hidden md:block" />
        <div>
          <Lbl>Net Amount</Lbl>
          <div className={roBoxCls}>{fix2(totals.netAmount)}</div>
        </div>

        <div className="hidden md:block" />
        <label>
          <Lbl>236 GH Percent</Lbl>
          <input
            type="number"
            min="0"
            step="any"
            className={`${inputCls} text-right`}
            value={ghPct}
            placeholder="0"
            onChange={(e) => {
              setGhPct(e.target.value);
              setGhAmtOverride(null);
            }}
          />
        </label>
        <label>
          <Lbl>236 GH Amount</Lbl>
          <input
            type="number"
            min="0"
            step="any"
            placeholder="0"
            className={`${inputCls} text-right`}
            value={ghAmtOverride !== null ? ghAmtOverride : totals.ghDerived === 0 ? "" : String(totals.ghDerived)}
            onChange={(e) => setGhAmtOverride(e.target.value)}
          />
        </label>
        <div>
          <Lbl>Total Amount</Lbl>
          <div className={roBoxCls}>{fix2(totals.total)}</div>
        </div>

        <div className="hidden md:block" />
        <div className="hidden md:block" />
        <div className="hidden md:block" />
        <label>
          <Lbl>Cash Received</Lbl>
          <input
            type="number"
            min="0"
            step="any"
            placeholder="0"
            className={`${inputCls} text-right`}
            value={cash}
            onChange={(e) => setCash(e.target.value)}
          />
        </label>
      </div>

      <div className="flex justify-end border-t border-gray-200 mt-6 pt-4">
        <Actions />
      </div>
    </div>
  );
}