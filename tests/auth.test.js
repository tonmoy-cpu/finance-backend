require("dotenv").config();
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../src/app");
const { User } = require("../src/models/User");

beforeAll(async () => {
  const uri = process.env.MONGO_URI.replace(/\/[^/?]+(\?|$)/, "/finance_test$1");
  await mongoose.connect(uri);
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
}, 60000);

afterEach(async () => {
  await User.deleteMany({});
});

describe("Auth Routes", () => {
  const validUser = {
    name: "Test User",
    email: "test@example.com",
    password: "password123",
  };

  describe("POST /api/auth/register", () => {
    it("should register a new user and return a token", async () => {
      const res = await request(app).post("/api/auth/register").send(validUser);
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty("token");
      expect(res.body.data.user.role).toBe("viewer");
    });

    it("should reject duplicate email", async () => {
      await request(app).post("/api/auth/register").send(validUser);
      const res = await request(app).post("/api/auth/register").send(validUser);
      expect(res.statusCode).toBe(409);
    });

    it("should reject invalid email format", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ ...validUser, email: "not-an-email" });
      expect(res.statusCode).toBe(422);
      expect(res.body.errors[0].field).toBe("email");
    });

    it("should reject short password", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ ...validUser, password: "123" });
      expect(res.statusCode).toBe(422);
    });

    it("should not allow role assignment during public registration", async () => {
      const res = await request(app)
        .post("/api/auth/register")
        .send({ ...validUser, role: "admin" });
      expect(res.statusCode).toBe(201);
      expect(res.body.data.user.role).toBe("viewer");
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await request(app).post("/api/auth/register").send(validUser);
    });

    it("should login with correct credentials", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: validUser.email, password: validUser.password });
      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveProperty("token");
    });

    it("should reject wrong password", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: validUser.email, password: "wrongpassword" });
      expect(res.statusCode).toBe(401);
    });

    it("should reject non-existent email", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "nobody@example.com", password: "password123" });
      expect(res.statusCode).toBe(401);
    });
  });

  describe("GET /api/auth/me", () => {
    it("should return user profile when authenticated", async () => {
      const loginRes = await request(app).post("/api/auth/register").send(validUser);
      const token = loginRes.body.data.token;
      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.email).toBe(validUser.email);
    });

    it("should reject request with no token", async () => {
      const res = await request(app).get("/api/auth/me");
      expect(res.statusCode).toBe(401);
    });

    it("should reject request with invalid token", async () => {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalidtoken");
      expect(res.statusCode).toBe(401);
    });
  });
});
