import Invoice from "../models/Invoice.js";

// These fields are locked after submission to FBR (to match the FBR record).
// Status, payment (receivedAmount) and remarks/notes can still be changed.
export const LOCKED_WHEN_SUBMITTED = [
  "items",
  "business",
  "client",
  "date",
  "taxPct",
  "discountPct",
  "gh236Pct",
  "otherChargesAmount",
  "invoiceType",
];

// A cancelled invoice's stock is not counted.
export function isStockActive(status) {
  return status !== "cancelled";
}

// Items "signature" (item + qty). If it is the same, stock is not adjusted again.
export function itemsKey(items) {
  return JSON.stringify((items || []).map((i) => [String(i.itemId || ""), Number(i.qty) || 0]));
}

// Status based on payment:
//  - draft / cancelled: nothing changes
//  - full amount received (receivedAmount >= total) -> paid
//  - was paid but the full amount is no longer received -> sent
export function nextPaymentStatus({ status, total, receivedAmount }) {
  if (status === "draft" || status === "cancelled") return status;
  const fullyPaid = Number(total) > 0 && Number(receivedAmount) + 0.005 >= Number(total);
  if (fullyPaid) return "paid";
  if (status === "paid") return "sent";
  return status;
}

// Invoices whose due date has passed and whose full amount has not been received are marked "overdue".
export async function refreshOverdue(now = new Date()) {
  await Invoice.updateMany({ status: "sent", dueDate: { $lt: now } }, { $set: { status: "overdue" } });
}

// Snapshot of only the locked fields (for comparison)
export function pickLocked(obj) {
  const out = {};
  LOCKED_WHEN_SUBMITTED.forEach((k) => (out[k] = obj[k]));
  return out;
}
