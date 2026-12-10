import mongoose, { Schema } from "mongoose";

const ItemSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, ref: "InventoryItem" }, // linked Inventory item, if picked from Setups
    desc: { type: String, default: "", trim: true },
    productCode: { type: String, default: "", trim: true },
    productName: { type: String, default: "", trim: true },
    warehouse: { type: String, default: "" },
    stockAvailable: { type: Number, default: 0 },
    qty: { type: Number, required: true, min: 0, default: 1 },
    rate: { type: Number, required: true, min: 0, default: 0 },
    amount: { type: Number, required: true, default: 0 },

    // --- FBR Digital Invoicing fields (optional until you submit to FBR) ---
    hsCode: { type: String, default: "", trim: true }, // e.g. "1234.5678"
    uom: { type: String, default: "Numbers, pieces, units", trim: true },
    taxRatePct: { type: Number, default: null, min: 0, max: 100 }, // falls back to invoice.taxPct if null
    saleType: { type: String, default: "Goods at Standard Rate (default)", trim: true },

    // --- Per-item SRO / retail-price breakdown (Third Schedule items etc.) ---
    retailValue: { type: Number, default: null },
    sroId: { type: String, default: "" },
    sroItemNo: { type: String, default: "" },
    saleRate: { type: Number, default: null }, // falls back to `rate` if null
    furtherTaxPct: { type: Number, default: 0 },
    itemRemarks: { type: String, default: "" },

    // --- Digital Invoicing form columns (amounts below are computed on save) ---
    discountPct: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    grossAmount: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    whtAmount: { type: Number, default: 0 }, // Sales Tax Withheld At Source
    extraTax: { type: Number, default: 0 },
    fedPayable: { type: Number, default: 0 },
    furtherTaxAmount: { type: Number, default: 0 },
    netAmount: { type: Number, default: 0 },
  },
  { _id: false }
);

const OtherChargeSchema = new Schema(
  { desc: { type: String, default: "" }, amount: { type: Number, default: 0 } },
  { _id: false }
);

const DeliveryDetailSchema = new Schema(
  {
    itemDesc: { type: String, default: "" },
    deliveryDate: { type: Date },
    deliveryQty: { type: Number, default: 0 },
    gatePassNo: { type: String, default: "" },
    remarks: { type: String, default: "" },
  },
  { _id: false }
);

const PartySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, trim: true },
    ntn: { type: String, default: "" },
    cnic: { type: String, default: "" },

    // --- FBR Digital Invoicing fields ---
    province: { type: String, default: "" }, // e.g. "Sindh", "Punjab"
    registrationType: {
      type: String,
      enum: ["Registered", "Unregistered", ""],
      default: "",
    },
  },
  { _id: false }
);

const FbrSchema = new Schema(
  {
    status: {
      type: String,
      enum: ["not_submitted", "pending", "submitted", "failed"],
      default: "not_submitted",
    },
    irn: { type: String, default: "" }, // FBR invoice reference number
    qrCode: { type: String, default: "" }, // base64 image data returned by FBR
    invoiceRefNo: { type: String, default: "" }, // what we sent as our idempotency ref
    error: { type: String, default: "" },
    submittedAt: { type: Date },
  },
  { _id: false }
);

const InvoiceSchema = new Schema(
  {
    number: { type: String, required: true, trim: true, unique: true, index: true },
    date: { type: Date, required: true, default: Date.now },
    dueDate: { type: Date }, // defaults to date + 7 days on save

    business: { type: PartySchema, required: true },
    client: { type: PartySchema, required: true },

    items: {
      type: [ItemSchema],
      validate: (v) => Array.isArray(v) && v.length > 0,
    },

    taxPct: { type: Number, default: 0, min: 0, max: 100 },
    discountPct: { type: Number, default: 0, min: 0, max: 100 },

    subtotal: { type: Number, required: true, default: 0 },
    discountAmount: { type: Number, required: true, default: 0 },
    taxAmount: { type: Number, required: true, default: 0 },
    total: { type: Number, required: true, default: 0 },

    currency: { type: String, default: "PKR" },
    notes: { type: String, default: "" },

    // --- Digital Invoicing form header / totals ---
    manualRefNo: { type: String, default: "" },
    saleTaxType: { type: String, default: "Goods at standard rate (default)" },
    totalQty: { type: Number, default: 0 },
    whtTotal: { type: Number, default: 0 },
    extraTaxTotal: { type: Number, default: 0 },
    fedTotal: { type: Number, default: 0 },
    furtherTaxTotal: { type: Number, default: 0 },
    itemTotal: { type: Number, default: 0 },
    otherChargesAmount: { type: Number, default: 0 },
    netAmount: { type: Number, default: 0 },
    gh236Pct: { type: Number, default: 0 },
    gh236Amount: { type: Number, default: null }, // null = derive from gh236Pct

    // --- Transaction header, mirrors the Digital Invoicing screen ---
    transactionType: { type: String, default: "" }, // Sales Tax Slab description used for this sale
    site: { type: Schema.Types.ObjectId, ref: "Site" },
    store: { type: Schema.Types.ObjectId, ref: "Store" },
    paymentMode: { type: String, default: "Cash" }, // Cash | Credit | Bank Transfer | Cheque
    term: { type: String, default: "Cash" }, // Cash | Credit
    chequeNo: { type: String, default: "" },
    chequeDate: { type: Date },
    receivedAmount: { type: Number, default: 0 },
    remarks: { type: String, default: "" }, // internal note, not printed on the invoice

    quotationRef: { type: String, default: "" },
    saleNoRef: { type: String, default: "" },
    exchangeRate: { type: Number, default: 1 },
    account: { type: String, default: "" },
    condition: { type: String, default: "" },
    poNo1: { type: String, default: "" },
    poDate1: { type: Date },
    poNo2: { type: String, default: "" },
    poDate2: { type: Date },
    gpNo: { type: String, default: "" },
    gpDate: { type: Date },
    advanceIncomeTax: { type: Boolean, default: false },
    advanceIncomeTaxType: { type: String, default: "" },
    aitPct: { type: Number, default: 0 },
    discountBeforeAdvanceTax: { type: Number, default: 0 },
    othersGovtCharges: { type: Number, default: 0 },
    sro97Exemption: { type: Boolean, default: false },
    sro333Exemption: { type: Boolean, default: false },
    thirdScheduleItem: { type: Boolean, default: false },

    otherCharges: { type: [OtherChargeSchema], default: [] },
    deliveryDetail: { type: [DeliveryDetailSchema], default: [] },

    status: {
      type: String,
      enum: ["draft", "sent", "paid", "overdue", "cancelled"],
      default: "draft",
    },

    fbr: { type: FbrSchema, default: () => ({}) },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" },

    // --- Credit note (FBR "Debit Note") + cancel ---
    invoiceType: { type: String, enum: ["Sale Invoice", "Debit Note"], default: "Sale Invoice" },
    refInvoice: { type: Schema.Types.ObjectId, ref: "Invoice" }, // original invoice (for a credit note)
    refInvoiceNo: { type: String, default: "" }, // original FBR IRN (required for a debit note)
    cancelReason: { type: String, default: "" },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

const n = (v) => Number(v) || 0;
const r2 = (v) => Math.round(n(v) * 100) / 100;

// Item-level maths (same formulas as the frontend form):
//   amount = qty x rate
//   discount = amount x discount%        gross = amount - discount
//   tax = gross x tax rate  (or retail value x qty x rate when a fixed/retail value is given)
//   further tax = gross x further tax %
//   net = gross + tax + further tax + extra tax + FED
// Invoice level:
//   item total = sum of net, net amount = item total + other charges,
//   total = net amount + 236 GH amount
InvoiceSchema.pre("validate", function (next) {
  if (!this.dueDate) {
    const d = new Date(this.date || Date.now());
    d.setDate(d.getDate() + 7);
    this.dueDate = d;
  }

  const t = { qty: 0, amount: 0, discount: 0, tax: 0, wht: 0, extra: 0, fed: 0, further: 0, net: 0 };

  this.items.forEach((it) => {
    if (!it.desc) it.desc = it.productName || "";
    const qty = n(it.qty);
    it.amount = r2(qty * n(it.rate));
    const discPct = n(it.discountPct) || n(this.discountPct); // invoice-level % only for older invoices
    it.discountAmount = r2((it.amount * discPct) / 100);
    it.grossAmount = r2(it.amount - it.discountAmount);
    const taxRate = it.taxRatePct !== null && it.taxRatePct !== undefined ? n(it.taxRatePct) : n(this.taxPct);
    const taxBase = n(it.retailValue) > 0 ? n(it.retailValue) * qty : it.grossAmount;
    it.taxAmount = r2((taxBase * taxRate) / 100);
    it.furtherTaxAmount = r2((it.grossAmount * n(it.furtherTaxPct)) / 100);
    it.netAmount = r2(it.grossAmount + it.taxAmount + it.furtherTaxAmount + n(it.extraTax) + n(it.fedPayable));

    t.qty += qty;
    t.amount += it.amount;
    t.discount += it.discountAmount;
    t.tax += it.taxAmount;
    t.wht += n(it.whtAmount);
    t.extra += n(it.extraTax);
    t.fed += n(it.fedPayable);
    t.further += it.furtherTaxAmount;
    t.net += it.netAmount;
  });

  this.totalQty = t.qty;
  this.subtotal = r2(t.amount); // Item Amount
  this.discountAmount = r2(t.discount); // Item Discount
  this.taxAmount = r2(t.tax); // Item Tax
  this.whtTotal = r2(t.wht);
  this.extraTaxTotal = r2(t.extra);
  this.fedTotal = r2(t.fed);
  this.furtherTaxTotal = r2(t.further);
  this.itemTotal = r2(t.net);
  this.netAmount = r2(this.itemTotal + n(this.otherChargesAmount));
  if (this.gh236Amount === null || this.gh236Amount === undefined) {
    this.gh236Amount = r2((this.netAmount * n(this.gh236Pct)) / 100);
  }
  this.total = r2(this.netAmount + n(this.gh236Amount)); // Total Amount

  next();
});

export default mongoose.models.Invoice || mongoose.model("Invoice", InvoiceSchema);
