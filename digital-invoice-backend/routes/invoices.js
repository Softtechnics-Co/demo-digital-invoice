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

// Stock direction: normal sale = "out" (stock decreases). Debit note (credit note) = "in" (goods returned).
function directions(invoiceType) {
  const forward = invoiceType === "Debit Note" ? "in" : "out";
  return { forward, reverse: forward === "in" ? "out" : "in" };
}

// Snapshot of the invoice's current state
function snapshot(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  return {
    number: o.number,
    invoiceType: o.invoiceType || "Sale Invoice",
    status: o.status,
    items: o.items || [],
  };
}

// prev = previous state (null = new invoice), next = new state.
// If the invoice was active before and is now cancelled/deleted or its items changed, the old stock is restored.
// Then, if the new state is active, the new items' stock is applied.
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

// Syncs the status based on payment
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

// POST /api/invoices  -> create (stock is reduced immediately)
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
    res.status(400).json({ success: false, error: "Invalid data" });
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

    // FBR fields of an invoice already submitted to FBR cannot be changed
    if (invoice.fbr?.status === "submitted") {
      const before = JSON.stringify(pickLocked(invoice.toObject()));
      invoice.set(data);
      const after = JSON.stringify(pickLocked(invoice.toObject()));
      if (before !== after) {
        return res.status(409).json({
          success: false,
          error:
            "This invoice has already been submitted to FBR. Items, party or tax details cannot be changed. Only change the status, payment or remarks, or create a credit note.",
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
    res.status(400).json({ success: false, error: "Invalid data" });
  }
});

// POST /api/invoices/:id/cancel  -> cancel invoice, stock is restored
router.post("/:id/cancel", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (invoice.status === "cancelled") {
      return res.status(400).json({ success: false, error: "Invoice is already cancelled." });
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
        ? "Cancelled locally. The cancel/credit note process on the FBR portal must be done separately."
        : undefined;
    res.json({ success: true, data: invoice, message: note });
  } catch {
    res.status(400).json({ success: false, error: "Invalid request" });
  }
});

// POST /api/invoices/:id/credit-note -> create a Debit Note (credit note) against an FBR-submitted invoice
// Body (optional): { items: [{ index, qty }] } — if omitted, a credit note for the whole invoice
router.post("/:id/credit-note", async (req, res) => {
  try {
    const orig = await Invoice.findById(req.params.id).lean();
    if (!orig) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (orig.invoiceType === "Debit Note") {
      return res.status(400).json({ success: false, error: "A credit note cannot be made against a credit note." });
    }
    if (orig.status === "cancelled") {
      return res.status(400).json({ success: false, error: "A credit note cannot be created for a cancelled invoice." });
    }
    if (orig.fbr?.status !== "submitted" || !orig.fbr?.irn) {
      return res.status(400).json({
        success: false,
        error: "The original invoice must first be submitted to FBR for a credit note (IRN required).",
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
          .json({ success: false, error: `Quantity of item ${idx + 1} cannot exceed the original.` });
      }
      lines.push({ ...line, qty });
    }
    if (!lines.length) {
      return res.status(400).json({ success: false, error: "Give at least one item a quantity." });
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
      return res.status(400).json({ success: false, error: "A cancelled invoice cannot be submitted." });
    }
    if (invoice.fbr?.status === "submitted") {
      return res.status(409).json({ success: false, error: "This invoice has already been submitted to FBR.", data: invoice });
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
// Body: { invoices: [...] } — each entry has the same shape as POST /api/invoices. Results are returned in the same order.
router.post("/fbr-bulk-submit", async (req, res) => {
  const incoming = Array.isArray(req.body?.invoices) ? req.body.invoices : [];
  const results = [];

  for (const raw of incoming) {
    const number = String(raw?.number || "").trim();
    if (!number) {
      results.push({ number: "", success: false, error: "Invoice number is missing." });
      continue;
    }

    try {
      let invoice = await Invoice.findOne({ number });
      if (invoice?.fbr?.status === "submitted") {
        results.push({
          number,
          success: false,
          error: "This invoice has already been submitted to FBR.",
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

// DELETE /api/invoices/:id -> stock is restored, then deleted. An FBR-submitted invoice is not deleted.
router.delete("/:id", async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, error: "Invoice not found" });
    }
    if (invoice.fbr?.status === "submitted") {
      return res.status(409).json({
        success: false,
        error: "An invoice submitted to FBR cannot be deleted. Cancel it or create a credit note.",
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
