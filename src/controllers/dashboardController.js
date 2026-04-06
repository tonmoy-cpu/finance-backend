const { FinancialRecord } = require("../models/FinancialRecord");

/**
 * GET /api/dashboard/summary
 * Analyst, Admin — total income, expenses, net balance
 */
const getSummary = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    const dateFilter = buildDateFilter(startDate, endDate);

    const result = await FinancialRecord.aggregate([
      { $match: { isDeleted: false, ...dateFilter } },
      {
        $group: {
          _id: "$type",
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
    ]);

    const summary = { totalIncome: 0, totalExpenses: 0, netBalance: 0, incomeCount: 0, expenseCount: 0 };

    result.forEach(({ _id, total, count }) => {
      if (_id === "income") {
        summary.totalIncome = total;
        summary.incomeCount = count;
      } else if (_id === "expense") {
        summary.totalExpenses = total;
        summary.expenseCount = count;
      }
    });

    summary.netBalance = summary.totalIncome - summary.totalExpenses;

    res.status(200).json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/dashboard/category-breakdown
 * Analyst, Admin — totals grouped by category
 */
const getCategoryBreakdown = async (req, res, next) => {
  try {
    const { startDate, endDate, type } = req.query;

    const matchStage = { isDeleted: false, ...buildDateFilter(startDate, endDate) };
    if (type) matchStage.type = type;

    const breakdown = await FinancialRecord.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { category: "$category", type: "$type" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    // Reshape for easier frontend consumption
    const formatted = breakdown.map(({ _id, total, count }) => ({
      category: _id.category,
      type: _id.type,
      total,
      count,
    }));

    res.status(200).json({ success: true, data: formatted });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/dashboard/monthly-trends
 * Analyst, Admin — monthly income vs expense for the past N months
 */
const getMonthlyTrends = async (req, res, next) => {
  try {
    const months = parseInt(req.query.months) || 12;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months + 1);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    const trends = await FinancialRecord.aggregate([
      { $match: { isDeleted: false, date: { $gte: startDate } } },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
            type: "$type",
          },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    // Pivot to {year, month, income, expenses} per period
    const pivoted = {};
    trends.forEach(({ _id, total }) => {
      const key = `${_id.year}-${String(_id.month).padStart(2, "0")}`;
      if (!pivoted[key]) {
        pivoted[key] = { year: _id.year, month: _id.month, period: key, income: 0, expenses: 0 };
      }
      if (_id.type === "income") pivoted[key].income = total;
      else pivoted[key].expenses = total;
    });

    const data = Object.values(pivoted).map((p) => ({
      ...p,
      net: p.income - p.expenses,
    }));

    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/dashboard/recent-activity
 * Analyst, Admin — last N transactions
 */
const getRecentActivity = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);

    const records = await FinancialRecord.find()
      .populate("createdBy", "name")
      .sort({ createdAt: -1 })
      .limit(limit);

    res.status(200).json({ success: true, data: records });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/dashboard/weekly-trends
 * Analyst, Admin — daily totals for the past 7 days
 */
const getWeeklyTrends = async (req, res, next) => {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 6);
    startDate.setHours(0, 0, 0, 0);

    const trends = await FinancialRecord.aggregate([
      { $match: { isDeleted: false, date: { $gte: startDate } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
            type: "$type",
          },
          total: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.date": 1 } },
    ]);

    const pivoted = {};
    trends.forEach(({ _id, total }) => {
      if (!pivoted[_id.date]) {
        pivoted[_id.date] = { date: _id.date, income: 0, expenses: 0 };
      }
      if (_id.type === "income") pivoted[_id.date].income = total;
      else pivoted[_id.date].expenses = total;
    });

    res.status(200).json({ success: true, data: Object.values(pivoted) });
  } catch (error) {
    next(error);
  }
};

// ─── Helper ───────────────────────────────────────────────────────────────────
const buildDateFilter = (startDate, endDate) => {
  const filter = {};
  if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = new Date(startDate);
    if (endDate) filter.date.$lte = new Date(endDate);
  }
  return filter;
};

module.exports = { getSummary, getCategoryBreakdown, getMonthlyTrends, getRecentActivity, getWeeklyTrends };
