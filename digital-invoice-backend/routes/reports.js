import { Router } from "express";
import Invoice from "../models/Invoice.js";
import PurchaseInvoice from "../models/PurchaseInvoice.js";
import Customer from "../models/Customer.js";
import Supplier from "../models/Supplier.js";
import { protect } from "../middleware/auth.js";

const router = Router();
router.use(protect);

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round((n(v) + Number.EPSILON) * 100) / 100;

function range(q) {
  const from = q.from ? new Date(q.from + "T00:00:00.000Z") : null;
  const to = q.to ? new Date(q.to + "T23:59:59.999Z") : null;
  return { from, to };
}
const inRange = (d, { from, to }) => (!from || d >= from) && (!to || d <= to);
const iso = (d) => new Date(d).toISOString().slice(0, 10);

// ---- Ledger entries per party -------------------------------------------------
// Customer: sale invoice = Dr (total), amount received = Cr.  Balance = Dr - Cr.
// Supplier: purchase invoice = Cr (total net); Cash invoice is paid at once = Dr.  Balance = Cr - Dr.
async function customerEntries() {
  const invoices = await Invoice.find({ status: { $ne: "cancelled" } }).lean();
  const map = new Map(); // customer name -> entries
  for (const inv of invoices) {
    const name = inv.client?.name || "Unknown";
    if (!map.has(name)) map.set(name, []);
    const list = map.get(name);
    list.push({ date: inv.date, ref: inv.number, desc: "Sale Invoice", debit: n(inv.total), credit: 0 });
    if (n(inv.receivedAmount) > 0) {
      list.push({ date: inv.date, ref: inv.number, desc: "Amount Received", debit: 0, credit: n(inv.receivedAmount) });
    }
  }
  return map;
}

async function supplierEntries() {
  const [suppliers, invoices] = await Promise.all([Supplier.find({}).lean(), PurchaseInvoice.find({}).lean()]);
  const map = new Map(); // supplier id -> { name, entries }
  suppliers.forEach((s) => map.set(String(s._id), { name: s.name, entries: [] }));
  for (const inv of invoices) {
    const key = String(inv.supplier);
    if (!map.has(key)) map.set(key, { name: "Unknown", entries: [] });
    const list = map.get(key).entries;
    list.push({ date: inv.date, ref: inv.number, desc: `Purchase Invoice (${inv.type})`, debit: 0, credit: n(inv.totalNet) });
    if (inv.type === "Cash") {
      list.push({ date: inv.date, ref: inv.number, desc: "Cash Paid", debit: n(inv.totalNet), credit: 0 });
    }
  }
  return map;
}

const sortEntries = (e) => e.sort((a, b) => new Date(a.date) - new Date(b.date));

function summarise(entries, sign, rg) {
  // sign = 1 -> balance = debit - credit (customer), -1 -> credit - debit (supplier)
  let opening = 0;
  let debit = 0;
  let credit = 0;
  for (const e of entries) {
    const d = new Date(e.date);
    if (rg.from && d < rg.from) opening += sign * (e.debit - e.credit);
    else if (inRange(d, rg)) {
      debit += e.debit;
      credit += e.credit;
    }
  }
  const closing = opening + sign * (debit - credit);
  return { opening: r2(opening), debit: r2(debit), credit: r2(credit), closing: r2(closing) };
}

// GET /api/reports/parties?type=customer|supplier -> [{ id, name }]
router.get("/parties", async (req, res) => {
  try {
    if (req.query.type === "supplier") {
      const s = await Supplier.find({}).sort({ name: 1 }).lean();
      return res.json({ success: true, data: s.map((x) => ({ id: String(x._id), name: x.name })) });
    }
    const c = await Customer.find({}).sort({ name: 1 }).lean();
    res.json({ success: true, data: c.map((x) => ({ id: x.name, name: x.name })) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/reports/ledger?from&to  -> party-wise Opening / Debit / Credit / Closing
router.get("/ledger", async (req, res) => {
  try {
    const rg = range(req.query);
    const rows = [];

    const cust = await customerEntries();
    for (const [name, entries] of cust) {
      const s = summarise(entries, 1, rg);
      if (s.opening || s.debit || s.credit) rows.push({ type: "Customer", party: name, ...s });
    }
    const supp = await supplierEntries();
    for (const [, v] of supp) {
      const s = summarise(v.entries, -1, rg);
      if (s.opening || s.debit || s.credit) rows.push({ type: "Supplier", party: v.name, ...s });
    }
    rows.sort((a, b) => a.type.localeCompare(b.type) || a.party.localeCompare(b.party));
    res.json({ success: true, data: { rows } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/reports/party-ledger?type&party&from&to -> statement with running balance
router.get("/party-ledger", async (req, res) => {
  try {
    const { type, party } = req.query;
    if (!party) return res.status(400).json({ success: false, error: "Select a party" });
    const rg = range(req.query);
    const isSupplier = type === "supplier";
    const sign = isSupplier ? -1 : 1;

    let entries;
    if (isSupplier) entries = (await supplierEntries()).get(String(party))?.entries || [];
    else entries = (await customerEntries()).get(party) || [];
    sortEntries(entries);

    const s = summarise(entries, sign, rg);
    let running = s.opening;
    const rows = [{ date: "", ref: "", desc: "Opening Balance", debit: 0, credit: 0, balance: s.opening }];
    for (const e of entries) {
      if (!inRange(new Date(e.date), rg)) continue;
      running = r2(running + sign * (e.debit - e.credit));
      rows.push({ date: iso(e.date), ref: e.ref, desc: e.desc, debit: r2(e.debit), credit: r2(e.credit), balance: running });
    }
    res.json({ success: true, data: { rows, totals: { debit: s.debit, credit: s.credit, balance: s.closing } } });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// GET /api/reports/outstanding?type=customer|supplier
router.get("/outstanding", async (req, res) => {
  try {
    const today = new Date();
    if (req.query.type === "supplier") {
      const [suppliers, invoices] = await Promise.all([
        Supplier.find({}).sort({ name: 1 }).lean(),
        PurchaseInvoice.find({ type: "Credit" }).lean(),
      ]);
      const rows = suppliers
        .filter((s) => n(s.balance) !== 0)
        .map((s) => {
          const mine = invoices.filter((i) => String(i.supplier) === String(s._id)).sort((a, b) => new Date(a.date) - new Date(b.date));
          const oldest = mine[0] ? Math.max(0, Math.floor((today - new Date(mine[0].date)) / 86400000)) : 0;
          return {
            party: s.name,
            mobile: s.mobile || "",
            creditDays: s.creditLimitDays || 0,
            invoices: mine.length,
            oldestDays: oldest,
            outstanding: r2(s.balance),
          };
        });
      return res.json({ success: true, data: { rows } });
    }

    const invoices = await Invoice.find({ status: { $ne: "cancelled" } }).lean();
    const map = new Map();
    for (const inv of invoices) {
      const due = r2(n(inv.total) - n(inv.receivedAmount));
      if (due <= 0) continue;
      const name = inv.client?.name || "Unknown";
      const g = map.get(name) || { party: name, mobile: inv.client?.phone || "", invoices: 0, oldestDays: 0, outstanding: 0 };
      g.invoices += 1;
      g.outstanding = r2(g.outstanding + due);
      g.oldestDays = Math.max(g.oldestDays, Math.max(0, Math.floor((today - new Date(inv.date)) / 86400000)));
      map.set(name, g);
    }
    const customers = await Customer.find({}).lean();
    const days = Object.fromEntries(customers.map((c) => [c.name, c.creditLimitDays || 0]));
    const rows = [...map.values()].map((g) => ({ ...g, creditDays: days[g.party] || 0 })).sort((a, b) => b.outstanding - a.outstanding);
    res.json({ success: true, data: { rows } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/reports/sale-tax?from&to -> output tax (sales) vs input tax (purchases)
router.get("/sale-tax", async (req, res) => {
  try {
    const rg = range(req.query);
    const dateFilter = {};
    if (rg.from) dateFilter.$gte = rg.from;
    if (rg.to) dateFilter.$lte = rg.to;
    const filter = Object.keys(dateFilter).length ? { date: dateFilter } : {};

    const [sales, purchases, suppliers] = await Promise.all([
      Invoice.find({ ...filter, status: { $ne: "cancelled" } }).sort({ date: 1 }).lean(),
      PurchaseInvoice.find(filter).sort({ date: 1 }).lean(),
      Supplier.find({}).lean(),
    ]);
    const sup = Object.fromEntries(suppliers.map((s) => [String(s._id), s]));

    const rows = [];
    for (const inv of sales) {
      const value = r2(n(inv.subtotal) - n(inv.discountAmount));
      const tax = r2(n(inv.taxAmount));
      const further = r2(n(inv.furtherTaxTotal) + n(inv.extraTaxTotal) + n(inv.fedTotal));
      rows.push({
        kind: "Sale",
        date: iso(inv.date),
        number: inv.number,
        party: inv.client?.name || "",
        ntn: inv.client?.ntn || inv.client?.cnic || "",
        value,
        tax,
        further,
        total: r2(value + tax + further),
      });
    }
    for (const inv of purchases) {
      const value = r2(n(inv.totalAmount) - n(inv.totalDiscount));
      const tax = r2(n(inv.totalTax));
      rows.push({
        kind: "Purchase",
        date: iso(inv.date),
        number: inv.number,
        party: sup[String(inv.supplier)]?.name || "",
        ntn: sup[String(inv.supplier)]?.ntnNo || "",
        value,
        tax,
        further: 0,
        total: r2(value + tax),
      });
    }
    const sum = (kind, f) => r2(rows.filter((r) => r.kind === kind).reduce((s, r) => s + r[f], 0));
    const outputTax = r2(sum("Sale", "tax") + sum("Sale", "further"));
    const inputTax = sum("Purchase", "tax");
    res.json({
      success: true,
      data: {
        rows,
        summary: {
          salesValue: sum("Sale", "value"),
          outputTax,
          purchaseValue: sum("Purchase", "value"),
          inputTax,
          netPayable: r2(outputTax - inputTax),
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
