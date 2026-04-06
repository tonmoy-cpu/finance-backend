require("dotenv").config();
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const { User } = require("../src/models/User");
const { FinancialRecord } = require("../src/models/FinancialRecord");

let adminToken, analystToken, viewerToken;
let adminUser;

beforeAll(async () => {
  const uri = process.env.MONGO_URI.replace(/\/[^/?]+(\?|$)/, "/finance_records_test$1");
  await mongoose.connect(uri);
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
}, 60000);

beforeEach(async () => {
  await User.deleteMany({});
  await FinancialRecord.deleteMany({});

  adminUser = await User.create({
    name: "Admin", email: "admin@test.com", password: "admin123", role: "admin",
  });
  await User.create({ name: "Analyst", email: "analyst@test.com", password: "analyst123", role: "analyst" });
  await User.create({ name: "Viewer", email: "viewer@test.com", password: "viewer123", role: "viewer" });

  const loginAndGetToken = async (email, password) => {
    const res = await request(app).post("/api/auth/login").send({ email, password });
    return res.body.data.token;
  };

  adminToken = await loginAndGetToken("admin@test.com", "admin123");
  analystToken = await loginAndGetToken("analyst@test.com", "analyst123");
  viewerToken = await loginAndGetToken("viewer@test.com", "viewer123");
});

const sampleRecord = {
  amount: 5000,
  type: "income",
  category: "salary",
  date: "2024-06-15",
  notes: "June salary",
};

describe("Records — Access Control", () => {
  it("viewer can read records", async () => {
    const res = await request(app)
      .get("/api/records")
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(res.statusCode).toBe(200);
  });

  it("viewer CANNOT create a record", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${viewerToken}`)
      .send(sampleRecord);
    expect(res.statusCode).toBe(403);
  });

  it("analyst can read records", async () => {
    const res = await request(app)
      .get("/api/records")
      .set("Authorization", `Bearer ${analystToken}`);
    expect(res.statusCode).toBe(200);
  });

  it("analyst CANNOT create a record", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${analystToken}`)
      .send(sampleRecord);
    expect(res.statusCode).toBe(403);
  });

  it("admin CAN create a record", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(sampleRecord);
    expect(res.statusCode).toBe(201);
  });

  it("unauthenticated user CANNOT access records", async () => {
    const res = await request(app).get("/api/records");
    expect(res.statusCode).toBe(401);
  });
});

describe("Records — CRUD", () => {
  let recordId;

  beforeEach(async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(sampleRecord);
    recordId = res.body.data._id;
  });

  it("should create a record with correct fields", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(sampleRecord);
    expect(res.body.data.amount).toBe(5000);
    expect(res.body.data.type).toBe("income");
    expect(res.body.data.category).toBe("salary");
  });

  it("should fetch a record by id", async () => {
    const res = await request(app)
      .get(`/api/records/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data._id).toBe(recordId);
  });

  it("should update a record", async () => {
    const res = await request(app)
      .put(`/api/records/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 6000 });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.amount).toBe(6000);
  });

  it("should soft-delete a record", async () => {
    const delRes = await request(app)
      .delete(`/api/records/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(delRes.statusCode).toBe(200);

    const getRes = await request(app)
      .get(`/api/records/${recordId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(getRes.statusCode).toBe(404);
  });

  it("should return 404 for non-existent record", async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app)
      .get(`/api/records/${fakeId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("Records — Filtering", () => {
  beforeEach(async () => {
    await request(app).post("/api/records").set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 1000, type: "income", category: "salary", date: "2024-01-10" });
    await request(app).post("/api/records").set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 200, type: "expense", category: "groceries", date: "2024-02-05" });
    await request(app).post("/api/records").set("Authorization", `Bearer ${adminToken}`)
      .send({ amount: 500, type: "expense", category: "rent", date: "2024-03-01" });
  });

  it("should filter by type=income", async () => {
    const res = await request(app)
      .get("/api/records?type=income")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.data.every((r) => r.type === "income")).toBe(true);
  });

  it("should filter by category=groceries", async () => {
    const res = await request(app)
      .get("/api/records?category=groceries")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.data.every((r) => r.category === "groceries")).toBe(true);
  });

  it("should filter by date range", async () => {
    const res = await request(app)
      .get("/api/records?startDate=2024-01-01&endDate=2024-01-31")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.data.length).toBe(1);
  });

  it("should paginate results", async () => {
    const res = await request(app)
      .get("/api/records?page=1&limit=2")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
    expect(res.body.pagination).toHaveProperty("totalPages");
  });
});

describe("Records — Validation", () => {
  it("should reject record with missing amount", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ type: "income", category: "salary" });
    expect(res.statusCode).toBe(422);
  });

  it("should reject record with invalid type", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...sampleRecord, type: "transfer" });
    expect(res.statusCode).toBe(422);
  });

  it("should reject record with invalid category", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...sampleRecord, category: "unknown_cat" });
    expect(res.statusCode).toBe(422);
  });

  it("should reject negative amount", async () => {
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...sampleRecord, amount: -100 });
    expect(res.statusCode).toBe(422);
  });
});
