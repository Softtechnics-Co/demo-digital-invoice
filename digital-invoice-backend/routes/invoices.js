import { Router } from "express";
import Invoice from "../models/Invoice.js";
import { protect } from "../middleware/auth.js";
import { submitInvoice as submitToFbr } from "../services/fbrService.js";
import { moveStock } from "../utils/stock.js";
import {
  isStockActive,
  itemsKey,
  nextPaymentStatus,
  pickLocked,
  refreshOverdue,
} from "../utils/invoiceLogic.js";
import { logAudit } from "../utils/audit.js";

const router = Router();

// All invoice routes require a logged-in user (staff or admin)
router.use(protect);

// Fields the invoice form is allowed to write.
const FIELDS = [
  "number", "date", "dueDate", "business", "client", "items",
  "manualRefNo", "poNo1", "saleTaxType", "remarks", "notes", "currency",
  "otherChargesAmount", "gh236Pct", "gh236Amount", "receivedAmount", "status",
  "taxPct", "discountPct",
];

function pickFields(body) {
  const out = {};
  FIELDS.forEach((k) => {
    if (body && body[k] !== undefined) out[k] = body[k];
  });
  return out;
}

// Auto Document No: INV-0001, INV-0002, ... (skips numbers already taken)
async function nextNumber() {
  let n = (await Invoice.countDocuments()) + 1;
  for (;;) {
    const num = `INV-${String(n).padStart(4, "0")}`;
    if (!(await Invoice.exists({ number: num }))) return num;
    n++;
  }
}

// Stock direction: normal sale = "out" (stock kam). Debit note (credit note) = "in" (maal wapas).
function directions(invoiceType) {
  const forward = invoiceType === "Debit Note" ? "in" : "out";
  return { forward, reverse: forward === "in" ? "out" : "in" };
}

// Invoice ki current state ka snapshot
function snapshot(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  return {
    number: o.number,
    invoiceType: o.invoiceType || "Sale Invoice",
    status: o.status,
    items: o.items || [],
  };
}

// prev = pehle wala state (null = naya invoice), next = naya state.
// Agar invoice pehle active thi aur ab cancel/delete ya items badle, to purana stock wapas karte hain.
// Phir agar naya state active hai to naye items ka stock apply karte hain.
async function adjustStock(prev, next, userId) {
  const { forward, reverse } = directions(next.invoiceType);
  const wasActive = prev ? isStockActive(prev.status) : false;
  const isActive = isStockActive(next.status);
  const changed = !prev || itemsKey(prev.items) !== itemsKey(next.items);

  if (prev && wasActive && (!isActive || changed)) {
    await moveStock(prev.items, reverse, { reference: prev.number, userId, note: `Reversed (${prev.number})` });
  }
  if (isActive && (!wasActive || changed)) {
    await moveStock(next.items, forward, { reference: next.number, userId, note: `Invoice ${next.number}` });
  }
}

// Payment ke hisaab se status sync karta hai
async function syncPaymentStatus(invoice) {
  const newStatus = nextPaymentStatus(invoice);
  if (newStatus !== invoice.status) {
    invoice.status = newStatus;
    await invoice.save();
  }
}

// GET /api/invoices  -> list, newest first, optional ?status=
router.get("/", async (req, res) => {
  try {
    await refreshOverdue();
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const invoices = await Invoice.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: invoices });
  } catch {
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// GET /api/invoices/:id
router.get("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    res.json({ success: true, data: invoice });
  } catch {
    res.status(400).json({ success: false, error: "Invalid request" });
  }
});

// POST /api/invoices  -> create (stock turant ghatta hai)
router.post("/", async (req, res) => {
  try {
    const data = pickFields(req.body);
    if (!data.number || !String(data.number).trim()) data.number = await nextNumber();
    const invoice = await Invoice.create({
      ...data,
      currency: data.currency || "PKR",
      status: data.status || "draft",
      invoiceType: "Sale Invoice",
      createdBy: req.user.id,
    });
    await syncPaymentStatus(invoice);
    await adjustStock(null, snapshot(invoice), req.user.id);
    await logAudit(req, "create", "Invoice", invoice._id, invoice.number);
    res.status(201).json({ success: true, data: invoice });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, error: "An invoice with this number already exists." });
    }
    res.status(400).json({ success: false, error: err.message || "Invalid data", details: err.errors ? Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) : undefined });
  }
});

// PUT /api/invoices/:id  -> update (status, payment, items, notes)
router.put("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    const prev = snapshot(invoice);
    const data = pickFields(req.body);
    delete data.number; // Document No never changes

    // Data protection: agar update mein items khali aayein, to purane items mat mitao
    if (Array.isArray(data.items) && data.items.length === 0 && invoice.items?.length) {
      delete data.items;
    }

    // FBR par submit ho chuki invoice ke FBR wale fields change nahi ho sakte
    if (invoice.fbr?.status === "submitted") {
      const before = JSON.stringify(pickLocked(invoice.toObject()));
      invoice.set(data);
      const after = JSON.stringify(pickLocked(invoice.toObject()));
      if (before !== after) {
        return res.status(409).json({
          success: false,
          error:
            "Ye invoice FBR par submit ho chuki hai. Items, party ya tax details change nahi ho sakti. Sirf status, payment ya remarks badlo, ya credit note banao.",
        });
      }
    } else {
      invoice.set(data);
    }

    await invoice.save(); // totals are recalculated on save
    await syncPaymentStatus(invoice);
    await adjustStock(prev, snapshot(invoice), req.user.id);
    await logAudit(req, "update", "Invoice", invoice._id, invoice.number);
    res.json({ success: true, data: invoice });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, error: "An invoice with this number already exists." });
    }
    res.status(400).json({ success: false, error: err.message || "Invalid data", details: err.errors ? Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) : undefined });
  }
});

// POST /api/invoices/:id/cancel  -> invoice cancel, stock wapas
router.post("/:id/cancel", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (invoice.status === "cancelled") {
      return res.status(400).json({ success: false, error: "Invoice pehle hi cancel ho chuki hai." });
    }

    const prev = snapshot(invoice);
    invoice.status = "cancelled";
    invoice.cancelReason = String(req.body?.reason || "").slice(0, 300);
    invoice.cancelledAt = new Date();
    await invoice.save();
    await adjustStock(prev, snapshot(invoice), req.user.id);
    await logAudit(req, "cancel", "Invoice", invoice._id, `${invoice.number}: ${invoice.cancelReason}`);

    const note =
      invoice.fbr?.status === "submitted"
        ? "Local cancel ho gaya. FBR portal par bhi cancel/credit note ka process alag se karna hoga."
        : undefined;
    res.json({ success: true, data: invoice, message: note });
  } catch {
    res.status(400).json({ success: false, error: "Invalid request" });
  }
});

// POST /api/invoices/:id/credit-note -> FBR submitted invoice ke against Debit Note (credit note) banao
// Body (optional): { items: [{ index, qty }] } — na ho to poori invoice ka credit note
router.post("/:id/credit-note", async (req, res) => {
  try {
    const orig = await Invoice.findById(req.params.id).lean();
    if (!orig) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (orig.invoiceType === "Debit Note") {
      return res.status(400).json({ success: false, error: "Credit note par dobara credit note nahi banta." });
    }
    if (orig.status === "cancelled") {
      return res.status(400).json({ success: false, error: "Cancelled invoice ka credit note nahi banta." });
    }
    if (orig.fbr?.status !== "submitted" || !orig.fbr?.irn) {
      return res.status(400).json({
        success: false,
        error: "Credit note ke liye pehle original invoice FBR par submit honi chahiye (IRN chahiye).",
      });
    }

    const requested = Array.isArray(req.body?.items) ? req.body.items : null;
    const lines = [];
    for (let idx = 0; idx < orig.items.length; idx++) {
      const line = orig.items[idx];
      let qty = Number(line.qty) || 0;
      if (requested) {
        const r = requested.find((x) => Number(x.index) === idx);
        qty = r ? Number(r.qty) || 0 : 0;
      }
      if (qty <= 0) continue;
      if (qty > (Number(line.qty) || 0)) {
        return res
          .status(400)
          .json({ success: false, error: `Item ${idx + 1} ki quantity original se zyada nahi ho sakti.` });
      }
      lines.push({ ...line, qty });
    }
    if (!lines.length) {
      return res.status(400).json({ success: false, error: "Kam az kam ek item ki quantity do." });
    }

    const number = await nextNumber();
    const cn = await Invoice.create({
      number,
      invoiceType: "Debit Note",
      refInvoice: orig._id,
      refInvoiceNo: orig.fbr.irn,
      date: new Date(),
      business: orig.business,
      client: orig.client,
      items: lines,
      taxPct: orig.taxPct,
      discountPct: orig.discountPct,
      currency: orig.currency,
      saleTaxType: orig.saleTaxType,
      paymentMode: orig.paymentMode,
      term: orig.term,
      site: orig.site,
      store: orig.store,
      remarks: `Credit note against ${orig.number}`,
      status: "draft",
      createdBy: req.user.id,
    });

    await adjustStock(null, snapshot(cn), req.user.id);
    await logAudit(req, "credit-note", "Invoice", cn._id, `${number} against ${orig.number}`);
    res.status(201).json({ success: true, data: cn });
  } catch {
    res.status(400).json({ success: false, error: "Invalid request" });
  }
});

// POST /api/invoices/:id/fbr-submit -> submit this invoice to FBR Digital Invoicing
router.post("/:id/fbr-submit", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (invoice.status === "cancelled") {
      return res.status(400).json({ success: false, error: "Cancelled invoice submit nahi ho sakti." });
    }
    if (invoice.fbr?.status === "submitted") {
      return res.status(409).json({ success: false, error: "Ye invoice pehle hi FBR par submit ho chuki hai.", data: invoice });
    }

    invoice.fbr.status = "pending";
    await invoice.save();

    const result = await submitToFbr(invoice.toObject());

    if (result.success) {
      invoice.fbr.status = "submitted";
      invoice.fbr.irn = result.irn;
      invoice.fbr.qrCode = result.qrCode || "";
      invoice.fbr.invoiceRefNo = invoice.number;
      invoice.fbr.error = "";
      invoice.fbr.submittedAt = new Date();
      await invoice.save();
      await logAudit(req, "fbr-submit", "Invoice", invoice._id, `${invoice.number} -> IRN ${result.irn}`);
      return res.json({ success: true, data: invoice });
    }

    invoice.fbr.status = "failed";
    invoice.fbr.error = [result.error, ...(result.missingFields || [])].filter(Boolean).join(" ");
    await invoice.save();
    return res.status(400).json({
      success: false,
      error: result.error,
      missingFields: result.missingFields || [],
      data: invoice,
    });
  } catch {
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// POST /api/invoices/fbr-bulk-submit -> upsert + submit many invoices to FBR at once
// Body: { invoices: [...] } — har entry POST /api/invoices jaisi shape. Har result ek order mein.
router.post("/fbr-bulk-submit", async (req, res) => {
  const incoming = Array.isArray(req.body?.invoices) ? req.body.invoices : [];
  const results = [];

  for (const raw of incoming) {
    const number = String(raw?.number || "").trim();
    if (!number) {
      results.push({ number: "", success: false, error: "Invoice number missing hai." });
      continue;
    }

    try {
      let invoice = await Invoice.findOne({ number });
      if (invoice?.fbr?.status === "submitted") {
        results.push({
          number,
          success: false,
          error: "Ye invoice pehle hi FBR par submit ho chuki hai.",
          irn: invoice.fbr.irn,
          invoiceId: invoice._id,
        });
        continue;
      }

      const prev = invoice ? snapshot(invoice) : null;
      const fields = {
        date: raw.date,
        dueDate: raw.dueDate,
        business: raw.business,
        client: raw.client,
        items: Array.isArray(raw.items) ? raw.items : [],
        taxPct: raw.taxPct,
        discountPct: raw.discountPct,
        currency: raw.currency || "PKR",
        notes: raw.notes || "",
      };
      if (invoice) {
        invoice.set(fields);
      } else {
        invoice = new Invoice({ ...fields, number, status: "draft", createdBy: req.user.id });
      }
      invoice.fbr.status = "pending";
      await invoice.save();
      await adjustStock(prev, snapshot(invoice), req.user.id);

      const result = await submitToFbr(invoice.toObject());

      if (result.success) {
        invoice.fbr.status = "submitted";
        invoice.fbr.irn = result.irn;
        invoice.fbr.qrCode = result.qrCode || "";
        invoice.fbr.invoiceRefNo = invoice.number;
        invoice.fbr.error = "";
        invoice.fbr.submittedAt = new Date();
        await invoice.save();
        await logAudit(req, "fbr-submit", "Invoice", invoice._id, `${number} -> IRN ${result.irn} (bulk)`);
        results.push({ number, success: true, irn: result.irn, qrCode: result.qrCode || "", invoiceId: invoice._id });
      } else {
        invoice.fbr.status = "failed";
        invoice.fbr.error = [result.error, ...(result.missingFields || [])].filter(Boolean).join(" ");
        await invoice.save();
        results.push({
          number,
          success: false,
          error: result.error,
          missingFields: result.missingFields || [],
          invoiceId: invoice._id,
        });
      }
    } catch (err) {
      results.push({ number, success: false, error: err.message });
    }
  }

  res.json({ success: true, data: results });
});

// DELETE /api/invoices/:id -> stock wapas, phir delete. FBR-submitted invoice delete nahi hoti.
router.delete("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (invoice.fbr?.status === "submitted") {
      return res.status(409).json({
        success: false,
        error: "FBR par submit invoice delete nahi ho sakti. Cancel karo ya credit note banao.",
      });
    }

    const prev = snapshot(invoice);
    await adjustStock(prev, { ...prev, status: "cancelled", items: [] }, req.user.id);
    await Invoice.deleteOne({ _id: invoice._id });
    await logAudit(req, "delete", "Invoice", invoice._id, invoice.number);
    res.json({ success: true, data: { id: req.params.id } });
  } catch {
    res.status(400).json({ success: false, error: "Invalid request" });
  }
});

export default router;