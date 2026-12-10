# Digital Invoice — Soft Technix ERP

Full ERP-style app: separate backend + frontend, MongoDB.

```
digital-invoice-backend/    Node.js/Express + MongoDB API (port 5000)
digital-invoice-frontend/   Next.js app (port 3000)
```

## What's included

**Auth & roles**
- Login required for every page. First signup becomes Admin automatically; every account after that requires an Admin to create it.

**Dashboard**
- Sales summary cards, pie chart (invoices by status), bar chart (last 6 months' sales)

**Setups**
- Company, Site, Store, Customer, Sales Tax Slab, Category (with image), Inventory (with image, HS Code, category/site links)
- Each is a full CRUD screen: table list + add/edit modal + delete

**Sale**
- Digital Invoicing — build an invoice, download PDF, print, save to database

**Reports**
- Filter saved invoices by Customer / Status / Invoice # / Amount, with live totals

**Help Manual**
- Downloadable PDF user manual, branded Soft Technix (`/help-manual`, file at `digital-invoice-frontend/public/Digital_Invoice_User_Manual.pdf`)

**Roles & Users** (Admin only)
- Create new Staff/Admin accounts

Sidebar includes a Search Menu (jump to any page by typing) and a notification bell showing the current session's login details.

## Run both locally

```bash
# Terminal 1
cd digital-invoice-backend
npm install
cp .env.example .env        # fill in MONGODB_URI, JWT_SECRET, FRONTEND_URL
npm run dev

# Terminal 2
cd digital-invoice-frontend
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL, same JWT_SECRET as backend
npm run dev
```

Open http://localhost:3000 → `/signup` to create the first admin → log in.

Full details in each folder's own README.md.

## FBR Digital Invoicing (optional)

The Sale → Digital Invoicing screen can submit invoices to Pakistan's FBR
(PRAL DI API) and print the returned IRN + QR code on the invoice.

1. Log in to `iris.fbr.gov.pk` with your business's NTN/CNIC → **Digital
   Invoicing → Integration Mode → "Proceed with PRAL as Licensed
   Integrator"** to get a bearer token.
2. In `digital-invoice-backend/.env`, set `FBR_BEARER_TOKEN` to that token.
   Leave `FBR_MODE=sandbox` until you've verified everything works.
3. On the invoice form, click **"Show FBR fields"** to fill in HS Code /
   Tax % per item, and fill in each party's Province + NTN. Save the
   invoice, then click **"Submit to FBR"**.

   For many invoices at once, use **Sale → FBR Bulk Submit**: download the
   sample Excel, fill it in (one row per item; rows sharing the same
   "Invoice Ref #" become one invoice), import it, then "Submit All to
   FBR". Once invoices show "Submitted", "Export PDF(s)" gives one PDF
   with every invoice's IRN + QR code.
4. Once real submissions pass FBR's 28 sandbox scenarios, switch
   `FBR_MODE=production` in the backend `.env`.

If `FBR_BEARER_TOKEN` isn't set, "Submit to FBR" will clearly say so
instead of pretending to succeed — nothing is faked.
