# Finance Data Processing and Access Control Backend

A well-structured Node.js + Express + MongoDB REST API for a finance dashboard system. Built as part of the Zorvyn SDE Intern screening assignment.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Design Decisions & Assumptions](#design-decisions--assumptions)
- [Setup & Installation](#setup--installation)
- [Running the Server](#running-the-server)
- [Seeding the Database](#seeding-the-database)
- [Running Tests](#running-tests)
- [Role-Based Access Control](#role-based-access-control)
- [API Reference](#api-reference)
- [Error Handling](#error-handling)
- [Optional Enhancements Implemented](#optional-enhancements-implemented)

---

## Tech Stack

| Layer       | Technology                        |
|-------------|-----------------------------------|
| Runtime     | Node.js                           |
| Framework   | Express.js                        |
| Database    | MongoDB with Mongoose ODM         |
| Auth        | JSON Web Tokens (JWT)             |
| Validation  | express-validator                 |
| Testing     | Jest + Supertest                  |
| Rate Limiting | express-rate-limit              |

---

## Project Structure

```
finance-backend/
├── src/
│   ├── config/
│   │   └── db.js                  # MongoDB connection
│   ├── models/
│   │   ├── User.js                # User schema with role enum
│   │   └── FinancialRecord.js     # Financial record schema
│   ├── middleware/
│   │   ├── auth.js                # JWT protect + authorize(roles)
│   │   ├── validators.js          # Input validation rules per route
│   │   └── errorHandler.js        # Global error handler
│   ├── controllers/
│   │   ├── authController.js      # register, login, getMe
│   │   ├── userController.js      # Admin user management
│   │   ├── recordController.js    # Financial record CRUD
│   │   └── dashboardController.js # Aggregation & analytics
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   ├── recordRoutes.js
│   │   └── dashboardRoutes.js
│   ├── utils/
│   │   └── seeder.js              # DB seeder with test accounts
│   ├── app.js                     # Express app setup
│   └── server.js                  # Entry point
├── tests/
│   ├── auth.test.js
│   ├── records.test.js
│   └── dashboard.test.js
├── .env.example
├── jest.config.js
├── package.json
└── README.md
```

---

## Design Decisions & Assumptions

### 1. Role Model
Three roles are defined with increasing privilege levels:

| Role     | View Records | Dashboard Analytics | Create/Update/Delete Records | Manage Users |
|----------|:---:|:---:|:---:|:---:|
| viewer   | ✅  | ❌  | ❌  | ❌  |
| analyst  | ✅  | ✅  | ❌  | ❌  |
| admin    | ✅  | ✅  | ✅  | ✅  |

**Assumption:** The `viewer` role can see financial records but not analytics, since raw records may be visible to basic users while insights are reserved for analysts. Dashboard access is the primary differentiation between viewer and analyst.

### 2. Public Registration Always Creates Viewers
Users registering via `/api/auth/register` are always assigned the `viewer` role. Elevating roles is an admin-only action via `PUT /api/users/:id`. This prevents privilege escalation through self-registration.

### 3. Soft Deletes on Financial Records
Financial records are never hard deleted. Instead, `isDeleted: true` and `deletedAt` are set. This is standard practice for financial data — audit trails must be preserved. A Mongoose pre-query hook automatically excludes soft-deleted records from all regular queries.

### 4. Password Security
Passwords are hashed using `bcryptjs` with a salt factor of 12. The `password` field has `select: false` in the schema, so it is never returned in API responses unless explicitly requested (only during login comparison).

### 5. Financial Record Categories
A predefined set of categories is enforced at the schema level: `salary`, `freelance`, `investment`, `rent`, `utilities`, `groceries`, `transport`, `healthcare`, `entertainment`, `education`, `other`. This makes aggregation queries consistent and predictable.

### 6. Dashboard Aggregation vs. On-the-fly Calculation
All dashboard metrics use MongoDB aggregation pipelines (`$group`, `$match`, `$sort`) rather than fetching and processing records in JavaScript. This keeps the system performant even with large datasets.

---

## Setup & Installation

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)

### Steps

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd finance-backend

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env and fill in your values
```

### `.env` Configuration

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/finance_dashboard
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=7d
NODE_ENV=development
```

---

## Running the Server

```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server will start at: `http://localhost:5000`

---

## Seeding the Database

Populates the DB with 3 test users and ~120 sample financial records:

```bash
npm run seed
```

**Test Credentials after seeding:**

| Role    | Email                    | Password     |
|---------|--------------------------|--------------|
| Admin   | admin@finance.dev        | admin123     |
| Analyst | analyst@finance.dev      | analyst123   |
| Viewer  | viewer@finance.dev       | viewer123    |

---

## Running Tests

Tests use a separate test database (`finance_*_test`) and clean up after themselves.

```bash
npm test
```

Three test suites are included:
- `auth.test.js` — registration, login, token validation
- `records.test.js` — CRUD, access control, filtering, validation
- `dashboard.test.js` — analytics endpoints, access control, math accuracy

---

## Role-Based Access Control

RBAC is implemented via two Express middleware functions in `src/middleware/auth.js`:

- **`protect`** — verifies JWT token, attaches `req.user`
- **`authorize(...roles)`** — checks `req.user.role` is in the allowed list

Usage in routes:
```js
router.post("/records", protect, authorize("admin"), createRecord);
router.get("/dashboard/summary", protect, authorize("analyst", "admin"), getSummary);
```

---

## API Reference

All protected routes require the header:
```
Authorization: Bearer <token>
```

---

### Auth

#### `POST /api/auth/register`
Create a new account. Role is always set to `viewer`.

**Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123"
}
```

**Response `201`:**
```json
{
  "success": true,
  "data": {
    "user": { "_id": "...", "name": "John Doe", "email": "...", "role": "viewer" },
    "token": "<jwt>"
  }
}
```

---

#### `POST /api/auth/login`
Authenticate and receive a JWT.

**Body:**
```json
{ "email": "admin@finance.dev", "password": "admin123" }
```

---

#### `GET /api/auth/me` 🔒
Returns the currently authenticated user.

---

### Users (Admin Only)

#### `GET /api/users`
Query params: `role`, `isActive`, `page`, `limit`

#### `GET /api/users/:id`

#### `PUT /api/users/:id`
**Body (any subset):**
```json
{ "name": "New Name", "role": "analyst", "isActive": false }
```

#### `DELETE /api/users/:id`
Permanently removes user. Cannot delete own account.

---

### Financial Records

#### `GET /api/records` 🔒 (all roles)
**Query params:**

| Param       | Type    | Description                              |
|-------------|---------|------------------------------------------|
| `type`      | string  | `income` or `expense`                    |
| `category`  | string  | e.g. `salary`, `rent`, `groceries`       |
| `startDate` | ISO8601 | Filter records from this date            |
| `endDate`   | ISO8601 | Filter records up to this date           |
| `page`      | number  | Page number (default: 1)                 |
| `limit`     | number  | Results per page (default: 20, max: 100) |
| `sortBy`    | string  | `date`, `amount`, or `createdAt`         |
| `order`     | string  | `asc` or `desc` (default: `desc`)        |

**Response `200`:**
```json
{
  "success": true,
  "data": [ ... ],
  "pagination": { "total": 120, "page": 1, "limit": 20, "totalPages": 6 }
}
```

---

#### `GET /api/records/:id` 🔒 (all roles)

#### `POST /api/records` 🔒 (admin only)
**Body:**
```json
{
  "amount": 5000,
  "type": "income",
  "category": "salary",
  "date": "2024-06-15",
  "notes": "June salary payment"
}
```

#### `PUT /api/records/:id` 🔒 (admin only)
Any subset of record fields.

#### `DELETE /api/records/:id` 🔒 (admin only)
Soft deletes the record (sets `isDeleted: true`). Record is excluded from all future queries.

---

### Dashboard Analytics (analyst + admin only)

#### `GET /api/dashboard/summary`
Returns total income, total expenses, net balance, and record counts.

**Query params:** `startDate`, `endDate` (optional, ISO8601)

**Response:**
```json
{
  "data": {
    "totalIncome": 28000,
    "totalExpenses": 9500,
    "netBalance": 18500,
    "incomeCount": 14,
    "expenseCount": 22
  }
}
```

---

#### `GET /api/dashboard/category-breakdown`
Totals grouped by category and type.

**Query params:** `startDate`, `endDate`, `type`

**Response:**
```json
{
  "data": [
    { "category": "salary", "type": "income", "total": 15000, "count": 3 },
    { "category": "rent", "type": "expense", "total": 3600, "count": 3 }
  ]
}
```

---

#### `GET /api/dashboard/monthly-trends`
Monthly income vs. expenses for the past N months.

**Query params:** `months` (default: 12)

**Response:**
```json
{
  "data": [
    { "year": 2024, "month": 1, "period": "2024-01", "income": 5000, "expenses": 1800, "net": 3200 }
  ]
}
```

---

#### `GET /api/dashboard/weekly-trends`
Daily income vs. expenses for the past 7 days.

---

#### `GET /api/dashboard/recent-activity`
Most recent N records.

**Query params:** `limit` (default: 10, max: 50)

---

## Error Handling

All errors follow a consistent format:

```json
{
  "success": false,
  "message": "Human-readable error description",
  "errors": [ { "field": "email", "message": "Valid email is required" } ]
}
```

| Status | Meaning                                    |
|--------|--------------------------------------------|
| 400    | Bad request / invalid ID format            |
| 401    | Missing or invalid JWT token               |
| 403    | Authenticated but insufficient permissions |
| 404    | Resource not found                         |
| 409    | Conflict (e.g., duplicate email)           |
| 422    | Validation error (bad input)               |
| 429    | Rate limit exceeded                        |
| 500    | Internal server error                      |

---

## Optional Enhancements Implemented

| Feature                | Status | Notes                                                     |
|------------------------|--------|-----------------------------------------------------------|
| JWT Authentication     | ✅     | Full token-based auth with expiry                         |
| Pagination             | ✅     | All list endpoints support `page` + `limit`               |
| Soft Delete            | ✅     | Records are flagged `isDeleted` instead of removed        |
| Rate Limiting          | ✅     | 100 req / 15 min per IP via `express-rate-limit`          |
| Unit / Integration Tests | ✅   | 3 test suites covering auth, records, dashboard           |
| Input Validation       | ✅     | `express-validator` with field-level error messages       |
| API Documentation      | ✅     | This README with full endpoint reference                  |
| Seeder Script          | ✅     | `npm run seed` for instant dev data                       |

---

## Tradeoffs Considered

- **No refresh tokens:** JWTs expire after 7 days. A production system would use refresh token rotation, but for this scope, a single token keeps things simple.
- **Predefined categories vs. dynamic:** Categories are hardcoded for consistent aggregation. A more flexible system might store categories as their own collection.
- **No pagination on dashboard:** Aggregation endpoints return all computed data because the shape is already summarized. Pagination is applied only to raw record listings.
