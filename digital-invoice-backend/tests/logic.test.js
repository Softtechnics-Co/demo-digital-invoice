import { test } from "node:test";
import assert from "node:assert/strict";
import { isStockActive, itemsKey, nextPaymentStatus, pickLocked } from "../utils/invoiceLogic.js";
import { sanitizeBody } from "../utils/crud.js";
import { buildPayload, findMissingFields } from "../services/fbrService.js";

test("cancelled invoice's stock is not active", () => {
  assert.equal(isStockActive("cancelled"), false);
  assert.equal(isStockActive("draft"), true);
  assert.equal(isStockActive("paid"), true);
});

test("itemsKey same items par same, qty badle to different", () => {
  const a = [{ itemId: "abc", qty: 2 }];
  const b = [{ itemId: "abc", qty: 2, rate: 99 }]; // a rate change does not change the stock
  const c = [{ itemId: "abc", qty: 3 }];
  assert.equal(itemsKey(a), itemsKey(b));
  assert.notEqual(itemsKey(a), itemsKey(c));
});

test("payment status: full amount received -> paid, then less -> sent", () => {
  assert.equal(nextPaymentStatus({ status: "sent", total: 1000, receivedAmount: 1000 }), "paid");
  assert.equal(nextPaymentStatus({ status: "overdue", total: 1000, receivedAmount: 1200 }), "paid");
  assert.equal(nextPaymentStatus({ status: "paid", total: 1000, receivedAmount: 400 }), "sent");
  assert.equal(nextPaymentStatus({ status: "sent", total: 1000, receivedAmount: 400 }), "sent");
});

test("draft and cancelled status do not change with payment", () => {
  assert.equal(nextPaymentStatus({ status: "draft", total: 100, receivedAmount: 100 }), "draft");
  assert.equal(nextPaymentStatus({ status: "cancelled", total: 100, receivedAmount: 100 }), "cancelled");
});

test("a 0-total invoice is not marked paid", () => {
  assert.equal(nextPaymentStatus({ status: "sent", total: 0, receivedAmount: 0 }), "sent");
});

test("pickLocked only takes FBR-locked fields", () => {
  const locked = pickLocked({ items: [1], status: "paid", remarks: "x", date: "d" });
  assert.deepEqual(Object.keys(locked).sort(), ["client", "business", "date", "discountPct", "gh236Pct", "invoiceType", "items", "otherChargesAmount", "taxPct"].sort());
  assert.equal("status" in locked, false);
});

test("sanitizeBody removes protected fields", () => {
  const out = sanitizeBody({ name: "A", _id: "x", createdBy: "u", __v: 3 });
  assert.deepEqual(out, { name: "A" });
});

const sampleInvoice = (over = {}) => ({
  number: "INV-0001",
  invoiceType: "Sale Invoice",
  date: new Date("2026-11-19T20:00:00Z"), // 20 Nov, 01:00 in Karachi
  business: { name: "Seller", ntn: "1234567", province: "Sindh", address: "Karachi" },
  client: { name: "Buyer", ntn: "7654321", province: "Punjab", address: "Lahore", registrationType: "Registered" },
  items: [{ hsCode: "1234.5678", desc: "Item", qty: 2, rate: 100, amount: 200, grossAmount: 200, taxAmount: 0, taxRatePct: 18 }],
  taxPct: 18,
  ...over,
});

test("FBR date uses Pakistan time (19 Nov in UTC, 20 Nov in PKT)", () => {
  const payload = buildPayload(sampleInvoice());
  assert.equal(payload.invoiceDate, "2026-11-20");
  assert.equal(payload.invoiceType, "Sale Invoice");
  assert.equal("refInvoiceNo" in payload, false);
});

test("credit note payload includes Debit Note and refInvoiceNo", () => {
  const payload = buildPayload(sampleInvoice({ invoiceType: "Debit Note", refInvoiceNo: "IRN-ABC-123" }));
  assert.equal(payload.invoiceType, "Debit Note");
  assert.equal(payload.refInvoiceNo, "IRN-ABC-123");
});

test("a credit note is not submitted without the original IRN", () => {
  const problems = findMissingFields(sampleInvoice({ invoiceType: "Debit Note", refInvoiceNo: "" }));
  assert.ok(problems.some((p) => p.includes("IRN")));
});
