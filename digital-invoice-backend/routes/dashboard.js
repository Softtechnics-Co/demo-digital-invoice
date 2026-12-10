import { Router } from "express";
import Invoice from "../models/Invoice.js";
import { protect } from "../middleware/auth.js";
import { refreshOverdue } from "../utils/invoiceLogic.js";

const router = Router();
router.use(protect);

const TZ = "Asia/Karachi";
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

// Year/month are calculated in that timezone (the server runs on UTC, Pakistan is 5 hours ahead)
function ymInTz(d) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric" }).formatToParts(d);
  return {
    y: Number(parts.find((p) => p.type === "year").value),
    m: Number(parts.find((p) => p.type === "month").value),
  };
}

// GET /api/dashboard/summary
// Runs as an aggregation (all invoices are not loaded into memory).
// Cancelled invoices are not added to the total; credit notes (Debit Notes) reduce the total.
router.get("/summary", async (req, res) => {
  try {
    await refreshOverdue();

    const stats = await Invoice.aggregate([
      {
        $group: {
          _id: { status: "$status", type: { $ifNull: ["$invoiceType", "Sale Invoice"] } },
          count: { $sum: 1 },
          total: { $sum: "$total" },
        },
      },
    ]);

    const statusCounts = { draft: 0, sent: 0, paid: 0, overdue: 0, cancelled: 0 };
    let totalSales = 0;
    let totalCount = 0;
    for (const row of stats) {
      const s = row._id.status;
      statusCounts[s] = (statusCounts[s] || 0) + row.count;
      if (s !== "cancelled") {
        totalCount += row.count;
        totalSales += row._id.type === "Debit Note" ? -row.total : row.total;
      }
    }

    // Pichhle 6 mahine (oldest -> newest)
    const cur = ymInTz(new Date());
    const months = [];
    for (let i = 5; i >= 0; i--) {
      let m = cur.m - i;
      let y = cur.y;
      while (m <= 0) {
        m += 12;
        y -= 1;
      }
      const label = new Date(Date.UTC(y, m - 1, 15)).toLocaleString("en", { month: "short", year: "2-digit", timeZone: "UTC" });
      months.push({ y, m, label, total: 0 });
    }
    const start = new Date(Date.UTC(months[0].y, months[0].m - 1, 1) - 24 * 60 * 60 * 1000);

    const monthly = await Invoice.aggregate([
      { $match: { status: { $ne: "cancelled" }, date: { $gte: start } } },
      {
        $group: {
          _id: {
            y: { $year: { date: "$date", timezone: TZ } },
            m: { $month: { date: "$date", timezone: TZ } },
            type: { $ifNull: ["$invoiceType", "Sale Invoice"] },
          },
          total: { $sum: "$total" },
        },
      },
    ]);
    for (const row of monthly) {
      const slot = months.find((x) => x.y === row._id.y && x.m === row._id.m);
      if (slot) slot.total += row._id.type === "Debit Note" ? -row.total : row.total;
    }

    res.json({
      success: true,
      data: {
        totalSales: r2(totalSales),
        totalCount,
        statusCounts,
        monthlySales: months.map(({ label, total }) => ({ label, total: r2(total) })),
      },
    });
  } catch {
    res.status(500).json({ success: false, error: "Server error" });
  }
});

export default router;
