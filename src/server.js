require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`\nAvailable routes:`);
    console.log(`  POST   /api/auth/register`);
    console.log(`  POST   /api/auth/login`);
    console.log(`  GET    /api/auth/me`);
    console.log(`  GET    /api/records`);
    console.log(`  POST   /api/records`);
    console.log(`  PUT    /api/records/:id`);
    console.log(`  DELETE /api/records/:id`);
    console.log(`  GET    /api/dashboard/summary`);
    console.log(`  GET    /api/dashboard/category-breakdown`);
    console.log(`  GET    /api/dashboard/monthly-trends`);
    console.log(`  GET    /api/dashboard/weekly-trends`);
    console.log(`  GET    /api/dashboard/recent-activity`);
    console.log(`  GET    /api/users          (admin only)`);
    console.log(`  PUT    /api/users/:id      (admin only)`);
    console.log(`  DELETE /api/users/:id      (admin only)\n`);
  });
};

startServer();
