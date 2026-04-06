const { body, query, param, validationResult } = require("express-validator");
const { CATEGORIES } = require("../models/FinancialRecord");
const { ROLES } = require("../models/User");

/**
 * Extracts validation errors and sends a 422 response if any exist
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Validation failed",
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

// ─── Auth Validators ──────────────────────────────────────────────────────────

const registerValidator = [
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 100 }),
  body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  body("role")
    .optional()
    .isIn(Object.values(ROLES))
    .withMessage(`Role must be one of: ${Object.values(ROLES).join(", ")}`),
  handleValidationErrors,
];

const loginValidator = [
  body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
  handleValidationErrors,
];

// ─── User Validators ──────────────────────────────────────────────────────────

const updateUserValidator = [
  body("name").optional().trim().notEmpty().isLength({ max: 100 }),
  body("role")
    .optional()
    .isIn(Object.values(ROLES))
    .withMessage(`Role must be one of: ${Object.values(ROLES).join(", ")}`),
  body("isActive").optional().isBoolean().withMessage("isActive must be a boolean"),
  handleValidationErrors,
];

// ─── Financial Record Validators ──────────────────────────────────────────────

const createRecordValidator = [
  body("amount")
    .isFloat({ min: 0.01 })
    .withMessage("Amount must be a positive number greater than 0"),
  body("type")
    .isIn(["income", "expense"])
    .withMessage("Type must be either 'income' or 'expense'"),
  body("category")
    .isIn(CATEGORIES)
    .withMessage(`Category must be one of: ${CATEGORIES.join(", ")}`),
  body("date").optional().isISO8601().withMessage("Date must be a valid ISO 8601 date"),
  body("notes").optional().trim().isLength({ max: 500 }).withMessage("Notes cannot exceed 500 characters"),
  handleValidationErrors,
];

const updateRecordValidator = [
  body("amount").optional().isFloat({ min: 0.01 }).withMessage("Amount must be a positive number"),
  body("type").optional().isIn(["income", "expense"]),
  body("category").optional().isIn(CATEGORIES),
  body("date").optional().isISO8601(),
  body("notes").optional().trim().isLength({ max: 500 }),
  handleValidationErrors,
];

const recordQueryValidator = [
  query("type").optional().isIn(["income", "expense"]),
  query("category").optional().isIn(CATEGORIES),
  query("startDate").optional().isISO8601().withMessage("startDate must be a valid date"),
  query("endDate").optional().isISO8601().withMessage("endDate must be a valid date"),
  query("page").optional().isInt({ min: 1 }).withMessage("page must be a positive integer"),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be between 1 and 100"),
  query("sortBy").optional().isIn(["date", "amount", "createdAt"]),
  query("order").optional().isIn(["asc", "desc"]),
  handleValidationErrors,
];

module.exports = {
  registerValidator,
  loginValidator,
  updateUserValidator,
  createRecordValidator,
  updateRecordValidator,
  recordQueryValidator,
};
