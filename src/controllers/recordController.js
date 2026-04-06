const { FinancialRecord } = require("../models/FinancialRecord");
const { ROLES } = require("../models/User");

/**
 * GET /api/records
 * Viewer, Analyst, Admin — get all records with filtering, sorting, pagination
 */
const getRecords = async (req, res, next) => {
  try {
    const {
      type,
      category,
      startDate,
      endDate,
      page = 1,
      limit = 20,
      sortBy = "date",
      order = "desc",
    } = req.query;

    const filter = {};
    if (type) filter.type = type;
    if (category) filter.category = category;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOrder = order === "asc" ? 1 : -1;

    const [records, total] = await Promise.all([
      FinancialRecord.find(filter)
        .populate("createdBy", "name email role")
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(parseInt(limit)),
      FinancialRecord.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: records,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/records/:id
 * Viewer, Analyst, Admin
 */
const getRecordById = async (req, res, next) => {
  try {
    const record = await FinancialRecord.findById(req.params.id).populate(
      "createdBy",
      "name email role"
    );

    if (!record) {
      return res.status(404).json({ success: false, message: "Record not found." });
    }

    res.status(200).json({ success: true, data: record });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/records
 * Admin only
 */
const createRecord = async (req, res, next) => {
  try {
    const { amount, type, category, date, notes } = req.body;

    const record = await FinancialRecord.create({
      amount,
      type,
      category,
      date: date || new Date(),
      notes,
      createdBy: req.user._id,
    });

    await record.populate("createdBy", "name email role");

    res.status(201).json({
      success: true,
      message: "Financial record created.",
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/records/:id
 * Admin only
 */
const updateRecord = async (req, res, next) => {
  try {
    const { amount, type, category, date, notes } = req.body;

    const record = await FinancialRecord.findByIdAndUpdate(
      req.params.id,
      { amount, type, category, date, notes },
      { new: true, runValidators: true }
    ).populate("createdBy", "name email role");

    if (!record) {
      return res.status(404).json({ success: false, message: "Record not found." });
    }

    res.status(200).json({ success: true, message: "Record updated.", data: record });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/records/:id
 * Admin only — soft delete (sets isDeleted: true)
 */
const deleteRecord = async (req, res, next) => {
  try {
    // Use setOptions to bypass the pre-find hook so we can find deleted records too
    const record = await FinancialRecord.findOneAndUpdate(
      { _id: req.params.id },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );

    if (!record) {
      return res.status(404).json({ success: false, message: "Record not found." });
    }

    res.status(200).json({ success: true, message: "Record deleted (soft)." });
  } catch (error) {
    next(error);
  }
};

module.exports = { getRecords, getRecordById, createRecord, updateRecord, deleteRecord };
