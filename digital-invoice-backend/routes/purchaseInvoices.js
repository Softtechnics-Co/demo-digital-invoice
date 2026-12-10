import { Router } from "express";
import PurchaseInvoice from "../models/PurchaseInvoice.js";
import Supplier from "../models/Supplier.js";
import InventoryItem from "../models/InventoryItem.js";
import StockMovement from "../models/StockMovement.js";
import { protect } from "../middleware/auth.js";

const router = Router();
router.use(protect);

const num = (v) => Number(v) || 0;
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

// Auto Document No: PI-0001, PI-0002, ...
async function nextNumber() {
  let n = (await PurchaseInvoice.countDocuments()) + 1;
  for (;;) {
    const no = `PI-${String(n).padStart(4, "0")}`;
    if (!(await PurchaseInvoice.exists({ number: no }))) return no;
    n++;
  }
}

// Recompute every amount on the server so totals can't be tampered with.
function computeItems(rawItems) {
  return (rawItems || [])
    .filter((it) => num(it.qty) > 0 || it.itemId || it.productName)
    .map((it) => {
      const qty = num(it.qty);
      const rate = num(it.rate);
      const amount = r2(qty * rate);
      const discountPct = num(it.discountPct);
      const discountAmount = r2((amount * discountPct) / 100);
      const taxPct = num(it.taxPct);
      const taxAmount = r2(((amount - discountAmount) * taxPct) / 100);
      return {
        itemId: it.itemId || undefined,
        productCode: it.productCode || "",
        productName: it.productName || "",
        warehouse: it.warehouse || "",
        stockAvailable: num(it.stockAvailable),
        qty,
        unit: it.unit || "",
        rate,
        amount,
        discountPct,
        discountAmount,
        taxPct,
        taxAmount,
        netAmount: r2(amount - discountAmount + taxAmount),
      };
    });
}

function computeTotals(items, cartage) {
  const sum = (k) => r2(items.reduce((s, i) => s + num(i[k]), 0));
  const totalNet = r2(sum("netAmount") + num(cartage));
  return {
    totalQty: sum("qty"),
    totalAmount: sum("amount"),
    totalDiscount: sum("discountAmount"),
    totalTax: sum("taxAmount"),
    cartageAmount: num(cartage),
    totalNet,
  };
}

// Add (sign = 1) or take back (sign = -1) the stock and supplier balance of an invoice.
async function applyEffects(inv, sign, userId) {
  for (const line of inv.items) {
    if (!line.itemId || !line.qty) continue;
    const item = await InventoryItem.findById(line.itemId);
    if (!item) continue;
    item.stockBalance = (item.stockBalance || 0) + sign * line.qty;
    await item.save();
    if (sign === 1) {
      await StockMovement.create({
        item: item._id,
        type: "in",
        qty: line.qty,
        rate: line.rate,
        date: inv.date,
        reference: inv.number,
        note: "Purchase Invoice",
        createdBy: userId,
      });
    }
  }
  if (sign === -1) {
    await StockMovement.deleteMany({ reference: inv.number, note: "Purchase Invoice" });
  }
  if (inv.type === "Credit") {
    await Supplier.findByIdAndUpdate(inv.supplier, { $inc: { balance: sign * num(inv.totalNet) } });
  }
}

// GET /api/purchase-invoices
router.get("/", async (req, res) => {
  try {
    const docs = await PurchaseInvoice.find({}).populate("supplier", "name").sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: docs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/purchase-invoices/last-rate/:itemId -> last purchase rate of a product
router.get("/last-rate/:itemId", async (req, res) => {
  try {
    const doc = await PurchaseInvoice.findOne({ "items.itemId": req.params.itemId }).sort({ date: -1, createdAt: -1 }).lean();
    const line = doc?.items.find((i) => String(i.itemId) === req.params.itemId);
    res.json({ success: true, data: { rate: line ? line.rate : 0 } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/purchase-invoices/:id
router.get("/:id", async (req, res) => {
  try {
    const doc = await PurchaseInvoice.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ success: false, error: "Not found" });
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/purchase-invoices
router.post("/", async (req, res) => {
  try {
    const b = req.body;
    if (!b.supplier) return res.status(400).json({ success: false, error: "Supplier is required" });
    const supplier = await Supplier.findById(b.supplier);
    if (!supplier) return res.status(400).json({ success: false, error: "Supplier not found" });

    const items = computeItems(b.items);
    if (items.length === 0) return res.status(400).json({ success: false, error: "Add at least one item" });

    const inv = await PurchaseInvoice.create({
      number: await nextNumber(),
      type: b.type === "Cash" ? "Cash" : "Credit",
      date: b.date || undefined,
      supplier: supplier._id,
      remarks: b.remarks || "",
      previousBalance: num(supplier.balance),
      items,
      ...computeTotals(items, b.cartageAmount),
    });
    await applyEffects(inv, 1, req.user?.id);
    res.status(201).json({ success: true, data: inv });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// PUT /api/purchase-invoices/:id -> undo old effects, save, apply new effects
router.put("/:id", async (req, res) => {
  try {
    const inv = await PurchaseInvoice.findById(req.params.id);
    if (!inv) return res.status(404).json({ success: false, error: "Not found" });
    const b = req.body;
    if (!b.supplier) return res.status(400).json({ success: false, error: "Supplier is required" });

    const items = computeItems(b.items);
    if (items.length === 0) return res.status(400).json({ success: false, error: "Add at least one item" });

    await applyEffects(inv, -1, req.user?.id);
    inv.type = b.type === "Cash" ? "Cash" : "Credit";
    if (b.date) inv.date = b.date;
    inv.supplier = b.supplier;
    inv.remarks = b.remarks || "";
    inv.items = items;
    Object.assign(inv, computeTotals(items, b.cartageAmount));
    await inv.save();
    await applyEffects(inv, 1, req.user?.id);
    res.json({ success: true, data: inv });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// DELETE /api/purchase-invoices/:id -> also reverses stock and supplier balance
router.delete("/:id", async (req, res) => {
  try {
    const inv = await PurchaseInvoice.findById(req.params.id);
    if (!inv) return res.status(404).json({ success: false, error: "Not found" });
    await applyEffects(inv, -1, req.user?.id);
    await inv.deleteOne();
    res.json({ success: true, data: { id: req.params.id } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

export default router;
