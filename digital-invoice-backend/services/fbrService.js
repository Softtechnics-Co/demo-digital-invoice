// FBR Digital Invoicing (PRAL DI API v1.12) integration.
//
// Docs: https://www.fbr.gov.pk/technical-documentation-di/163085/173959
//
// How it works:
//   1. Get a bearer token from iris.fbr.gov.pk (Digital Invoicing -> Integration
//      Mode -> "Proceed with PRAL as Licensed Integrator"). Put it in the
//      backend .env as FBR_BEARER_TOKEN.
//   2. Start in sandbox (FBR_MODE=sandbox, the default) and test against real
//      invoices before ever switching FBR_MODE=production.
//   3. This service builds the exact JSON FBR expects from our Invoice model
//      and posts it, returning { success, irn, qrCode, raw } or
//      { success:false, error }.
//
// We never fabricate an IRN or QR code — if the token isn't configured, or
// FBR rejects the payload, we return a clear error instead of pretending it
// worked.

const SANDBOX_URL =
  process.env.FBR_SANDBOX_URL || "https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata_sb";
const PRODUCTION_URL =
  process.env.FBR_PROD_URL || "https://gw.fbr.gov.pk/di_data/v1/di/postinvoicedata";

function isConfigured() {
  return Boolean(process.env.FBR_BEARER_TOKEN);
}

function endpointUrl() {
  return process.env.FBR_MODE === "production" ? PRODUCTION_URL : SANDBOX_URL;
}

// Format a JS Date (or date string) as FBR's expected "YYYY-MM-DD".
function fbrDate(d) {
  const date = d instanceof Date ? d : new Date(d);
  // YYYY-MM-DD in Pakistan time (UTC+5). toISOString returns UTC,
  // which made the PKT-midnight date one day earlier.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(date);
}

/**
 * Build the FBR invoice payload from our Invoice document (plain object or
 * mongoose doc — pass `.toObject()` or a `.lean()` result).
 */
function buildPayload(invoice) {
  const seller = invoice.business || {};
  const buyer = invoice.client || {};

  const money = (v) => Math.round((Number(v) || 0) * 100) / 100;

  const items = (invoice.items || []).map((it) => {
    const taxRatePct =
      it.taxRatePct !== null && it.taxRatePct !== undefined ? it.taxRatePct : invoice.taxPct || 0;
    // Value excluding sales tax = amount after discount (gross).
    const valueSalesExcludingST = money(
      it.grossAmount !== undefined && it.grossAmount !== null
        ? it.grossAmount
        : (it.qty || 0) * (it.rate || 0)
    );
    const salesTaxApplicable = money(
      it.taxAmount !== undefined && it.taxAmount !== null
        ? it.taxAmount
        : (valueSalesExcludingST * taxRatePct) / 100
    );
    const furtherTax = money(it.furtherTaxAmount);
    const extraTax = money(it.extraTax);
    const fedPayable = money(it.fedPayable);

    return {
      hsCode: it.hsCode || "",
      productDescription: it.desc || it.productName || "",
      rate: `${taxRatePct}%`,
      uoM: it.uom || "Numbers, pieces, units",
      quantity: it.qty || 0,
      totalValues: money(valueSalesExcludingST + salesTaxApplicable + furtherTax + extraTax + fedPayable),
      valueSalesExcludingST,
      fixedNotifiedValueOrRetailPrice: money(it.retailValue),
      salesTaxApplicable,
      salesTaxWithheldAtSource: money(it.whtAmount),
      extraTax,
      furtherTax,
      sroScheduleNo: it.sroId || "",
      fedPayable,
      discount: money(it.discountAmount),
      saleType: it.saleType || invoice.saleTaxType || "Goods at standard rate (default)",
      sroItemSerialNo: it.sroItemNo || "",
    };
  });

  return {
    invoiceType: invoice.invoiceType || "Sale Invoice",
    invoiceDate: fbrDate(invoice.date),
    sellerNTNCNIC: seller.ntn || "",
    sellerBusinessName: seller.name || "",
    sellerProvince: seller.province || "",
    sellerAddress: seller.address || "",
    buyerNTNCNIC: buyer.ntn || buyer.cnic || "",
    buyerBusinessName: buyer.name || "",
    buyerProvince: buyer.province || "",
    buyerAddress: buyer.address || "",
    buyerRegistrationType: buyer.registrationType || "Unregistered",
    invoiceRefNo: invoice.number,
    ...(invoice.refInvoiceNo ? { refInvoiceNo: invoice.refInvoiceNo } : {}),
    items,
  };
}

/**
 * Validate the pieces FBR requires before we even try to submit. Returns an
 * array of human-readable problems (Hinglish-ish, matching the app's tone);
 * empty array means "looks postable".
 */
function findMissingFields(invoice) {
  const problems = [];
  const seller = invoice.business || {};
  const buyer = invoice.client || {};

  if (!seller.ntn) problems.push("Business NTN/CNIC is missing (add it in Business details).");
  if (!seller.province) problems.push("Business province is missing.");
  if (!buyer.ntn && !buyer.cnic) problems.push("Client NTN or CNIC is missing.");
  if (!buyer.province) problems.push("Client province is missing.");

  if (invoice.invoiceType === "Debit Note" && !invoice.refInvoiceNo) {
    problems.push("IRN of the original invoice is missing for the credit note.");
  }

  (invoice.items || []).forEach((it, i) => {
    if (!it.hsCode) problems.push(`Item ${i + 1} ("${it.productName || it.desc || "no description"}") HS Code is missing.`);
  });

  return problems;
}

/**
 * Submit an invoice to FBR. Returns:
 *   { success: true, irn, qrCode, raw }
 *   { success: false, error, missingFields? }
 */
async function submitInvoice(invoice) {
  const missingFields = findMissingFields(invoice);
  if (missingFields.length) {
    return { success: false, error: "The invoice is not complete for FBR.", missingFields };
  }

  if (!isConfigured()) {
    return {
      success: false,
      error:
        "FBR token is not configured. Add FBR_BEARER_TOKEN to the backend .env (it is issued by iris.fbr.gov.pk), then try again.",
    };
  }

  const payload = buildPayload(invoice);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    const res = await fetch(endpointUrl(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FBR_BEARER_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const raw = await res.json().catch(() => null);

    if (!res.ok) {
      const msg =
        raw?.validationResponse?.error ||
        raw?.error ||
        `FBR rejected it (HTTP ${res.status}).`;
      return { success: false, error: msg, raw };
    }

    // Some FBR responses wrap the real result in validationResponse.
    const invoiceNumber = raw?.invoiceNumber || raw?.validationResponse?.invoiceNumber;
    const qrCode = raw?.QRCode || raw?.qrCode || "";

    if (!invoiceNumber) {
      const msg = raw?.validationResponse?.error || "No IRN received from FBR — check the response.";
      return { success: false, error: msg, raw };
    }

    return { success: true, irn: invoiceNumber, qrCode, raw };
  } catch (err) {
    if (err.name === "AbortError") {
      return { success: false, error: "FBR server timed out, please try again." };
    }
    return { success: false, error: err.message || "Could not connect to FBR." };
  }
}

export { buildPayload, findMissingFields, submitInvoice, isConfigured, endpointUrl };
