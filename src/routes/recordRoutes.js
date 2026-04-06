const express = require("express");
const router = express.Router();
const {
  getRecords,
  getRecordById,
  createRecord,
  updateRecord,
  deleteRecord,
} = require("../controllers/recordController");
const { protect, authorize } = require("../middleware/auth");
const {
  createRecordValidator,
  updateRecordValidator,
  recordQueryValidator,
} = require("../middleware/validators");

// All routes require authentication
router.use(protect);

// Read — available to all authenticated roles (viewer, analyst, admin)
router.get("/", recordQueryValidator, getRecords);
router.get("/:id", getRecordById);

// Write — admin only
router.post("/", authorize("admin"), createRecordValidator, createRecord);
router.put("/:id", authorize("admin"), updateRecordValidator, updateRecord);
router.delete("/:id", authorize("admin"), deleteRecord);

module.exports = router;
