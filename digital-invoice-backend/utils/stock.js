import mongoose from "mongoose";
import InventoryItem from "../models/InventoryItem.js";
import StockMovement from "../models/StockMovement.js";

// direction "out" = sold (stock decreases)  |  "in" = returned / reversal (stock increases)
// The update uses $inc so it is atomic; therefore two simultaneous requests cannot corrupt the stock.
export async function moveStock(items, direction, { reference = "", userId, note = "" } = {}) {
  const skipped = [];
  for (const line of items || []) {
    if (!line || !line.itemId || !mongoose.isValidObjectId(line.itemId)) continue;
    const qty = Number(line.qty) || 0;
    if (qty <= 0) continue;

    const delta = direction === "out" ? -qty : qty;
    const item = await InventoryItem.findByIdAndUpdate(
      line.itemId,
      { $inc: { stockBalance: delta } },
      { new: true }
    );
    if (!item) {
      skipped.push(String(line.itemId));
      continue;
    }
    await StockMovement.create({
      item: item._id,
      type: direction,
      qty,
      rate: Number(line.rate) || 0,
      reference,
      note,
      createdBy: userId,
    });
  }
  return skipped;
}
