import InventoryItem from "../models/InventoryItem.js";
import StockMovement from "../models/StockMovement.js";
import { createCrudRouter } from "../utils/crud.js";

const router = createCrudRouter(InventoryItem, { populate: ["category", "site"], writeRole: "staff" });

// POST /api/inventory/:id/stock-in -> record a purchase, increases stockBalance
router.post("/:id/stock-in", async (req, res) => {
  try {
    const { qty, rate, date, reference, note } = req.body;
    const qtyNum = Number(qty);
    if (!qtyNum || qtyNum <= 0) {
      return res.status(400).json({ success: false, error: "Qty must be a positive number." });
    }

    const item = await InventoryItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, error: "Item not found" });

    item.stockBalance = (item.stockBalance || 0) + qtyNum;
    await item.save();

    const movement = await StockMovement.create({
      item: item._id,
      type: "in",
      qty: qtyNum,
      rate: Number(rate) || 0,
      date: date || undefined,
      reference: reference || "",
      note: note || "",
      createdBy: req.user.id,
    });

    res.status(201).json({ success: true, data: { item, movement } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// POST /api/inventory/:id/stock-out -> manual stock reduction (damage, correction, etc.)
router.post("/:id/stock-out", async (req, res) => {
  try {
    const { qty, date, reference, note } = req.body;
    const qtyNum = Number(qty);
    if (!qtyNum || qtyNum <= 0) {
      return res.status(400).json({ success: false, error: "Qty must be a positive number." });
    }

    const item = await InventoryItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, error: "Item not found" });

    item.stockBalance = (item.stockBalance || 0) - qtyNum;
    await item.save();

    const movement = await StockMovement.create({
      item: item._id,
      type: "out",
      qty: qtyNum,
      date: date || undefined,
      reference: reference || "",
      note: note || "",
      createdBy: req.user.id,
    });

    res.status(201).json({ success: true, data: { item, movement } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/inventory/:id/movements -> stock ledger for one item, newest first
router.get("/:id/movements", async (req, res) => {
  try {
    const movements = await StockMovement.find({ item: req.params.id }).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ success: true, data: movements });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;