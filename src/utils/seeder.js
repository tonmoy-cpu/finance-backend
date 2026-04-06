require("dotenv").config();
const mongoose = require("mongoose");
const { User } = require("../models/User");
const { FinancialRecord } = require("../models/FinancialRecord");
const connectDB = require("../config/db");

const CATEGORIES = [
  "salary", "freelance", "investment", "rent", "utilities",
  "groceries", "transport", "healthcare", "entertainment", "education",
];

const randomBetween = (min, max) => Math.round((Math.random() * (max - min) + min) * 100) / 100;
const randomFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const seed = async () => {
  await connectDB();

  console.log("🌱 Clearing existing data...");
  await User.deleteMany({});
  await FinancialRecord.deleteMany({});

  console.log("👤 Creating users...");
  const [admin, analyst, viewer] = await User.create([
    { name: "Alice Admin", email: "admin@finance.dev", password: "admin123", role: "admin" },
    { name: "Bob Analyst", email: "analyst@finance.dev", password: "analyst123", role: "analyst" },
    { name: "Carol Viewer", email: "viewer@finance.dev", password: "viewer123", role: "viewer" },
  ]);

  console.log("💰 Creating financial records...");
  const records = [];
  const now = new Date();

  for (let i = 0; i < 120; i++) {
    const daysAgo = Math.floor(Math.random() * 365);
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);

    const type = Math.random() > 0.4 ? "expense" : "income";
    const category =
      type === "income"
        ? randomFrom(["salary", "freelance", "investment"])
        : randomFrom(CATEGORIES.slice(3));

    records.push({
      amount: type === "income" ? randomBetween(500, 10000) : randomBetween(10, 2000),
      type,
      category,
      date,
      notes: `Auto-generated ${type} record #${i + 1}`,
      createdBy: admin._id,
    });
  }

  await FinancialRecord.create(records);

  console.log("✅ Seed complete!\n");
  console.log("─────────────────────────────────────────");
  console.log("  Test Credentials:");
  console.log("  Admin    → admin@finance.dev     / admin123");
  console.log("  Analyst  → analyst@finance.dev   / analyst123");
  console.log("  Viewer   → viewer@finance.dev    / viewer123");
  console.log("─────────────────────────────────────────");

  process.exit(0);
};

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
