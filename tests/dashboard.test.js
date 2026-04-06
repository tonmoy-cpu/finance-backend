require("dotenv").config();
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const { User } = require("../src/models/User");
const { FinancialRecord } = require("../src/models/FinancialRecord");

let adminToken, analystToken, viewerToken;

beforeAll(async () => {
  const uri = process.env.MONGO_URI.replace(/\/[^/?]+(\?|$)/, "/finance_dashboard_test$1");
  await mongoose.connect(uri);

  await User.deleteMany({});
  await FinancialRecord.deleteMany({});

  const admin = await User.create({ name: "Admin", email: "admin@dash.com", password: "admin123", role: "admin" });
  await User.create({ name: "Analyst", email: "analyst@dash.com", password: "analyst123", role: "analyst" });
  await User.create({ name: "Viewer", email: "viewer@dash.com", password: "viewer123", role: "viewer" });

  const login = async (email, password) => {
    const r = await request(app).post("/api/auth/login").send({ email, password });
    return r.body.data.token;
  };

  adminToken = await login("admin@dash.com", "admin123");
  analystToken = await login("analyst@dash.com", "analyst123");
  viewerToken = await login("viewer@dash.com", "viewer123");

  await FinancialRecord.create([
    { amount: 5000, type: "income",  category: "salary",    date: new Date(), createdBy: admin._id },
    { amount: 3000, type: "income",  category: "freelance", date: new Date(), createdBy: admin._id },
    { amount: 1200, type: "expense", category: "rent",      date: new Date(), createdBy: admin._id },
    { amount: 300,  type: "expense", category: "groceries", date: new Date(), createdBy: admin._id },
    { amount: 150,  type: "expense", category: "utilities", date: new Date(), createdBy: admin._id },
  ]);
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
}, 60000);

describe("Dashboard — Access Control", () => {
  it("viewer CANNOT access dashboard summary", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.statusCode).toBe(403);
  });

  it("analyst CAN access dashboard summary", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${analystToken}`);
    expect(res.statusCode).toBe(200);
  });

  it("admin CAN access dashboard summary", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
  });
});

describe("Dashboard — Summary", () => {
  it("should return correct totals", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.success).toBe(true);
    expect(res.body.data.totalIncome).toBe(8000);
    expect(res.body.data.totalExpenses).toBe(1650);
    expect(res.body.data.netBalance).toBe(6350);
  });

  it("should have required summary fields", async () => {
    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${adminToken}`);
    const { data } = res.body;
    expect(data).toHaveProperty("totalIncome");
    expect(data).toHaveProperty("totalExpenses");
    expect(data).toHaveProperty("netBalance");
    expect(data).toHaveProperty("incomeCount");
    expect(data).toHaveProperty("expenseCount");
  });
});

describe("Dashboard — Category Breakdown", () => {
  it("should return breakdown grouped by category and type", async () => {
    const res = await request(app)
      .get("/api/dashboard/category-breakdown")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data[0]).toHaveProperty("category");
    expect(res.body.data[0]).toHaveProperty("total");
    expect(res.body.data[0]).toHaveProperty("type");
  });

  it("should support filtering by type", async () => {
    const res = await request(app)
      .get("/api/dashboard/category-breakdown?type=expense")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.data.every((r) => r.type === "expense")).toBe(true);
  });
});

describe("Dashboard — Monthly Trends", () => {
  it("should return monthly trend data", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly-trends")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    if (res.body.data.length > 0) {
      expect(res.body.data[0]).toHaveProperty("income");
      expect(res.body.data[0]).toHaveProperty("expenses");
      expect(res.body.data[0]).toHaveProperty("net");
    }
  });
});

describe("Dashboard — Recent Activity", () => {
  it("should return recent records", async () => {
    const res = await request(app)
      .get("/api/dashboard/recent-activity")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it("should respect limit param (max 50)", async () => {
    const res = await request(app)
      .get("/api/dashboard/recent-activity?limit=2")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
  });
});
