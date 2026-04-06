const express = require("express");
const router = express.Router();
const {
  getSummary,
  getCategoryBreakdown,
  getMonthlyTrends,
  getRecentActivity,
  getWeeklyTrends,
} = require("../controllers/dashboardController");
const { protect, authorize } = require("../middleware/auth");

// Dashboard is accessible to analyst and admin (not viewer)
router.use(protect, authorize("analyst", "admin"));

router.get("/summary", getSummary);
router.get("/category-breakdown", getCategoryBreakdown);
router.get("/monthly-trends", getMonthlyTrends);
router.get("/weekly-trends", getWeeklyTrends);
router.get("/recent-activity", getRecentActivity);

module.exports = router;
