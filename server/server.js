import express from "express";
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import seedAdmin from "./config/seedAdmin.js";
import authRoutes from "./routes/authRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import stateRoutes from "./routes/stateRoutes.js";

const app = express();
const PORT = process.env.PORT || 4000;
let databaseReady = false;
let readinessMessage = "Server is starting.";

app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.send("Hello from the server!");
});

app.get("/api/health", (req, res) => {
  const connected = databaseReady && mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "unavailable",
    database: connected ? "connected" : "unavailable",
    ...(!connected && {
      message: readinessMessage || "MongoDB connection is unavailable.",
    }),
  });
});

app.use("/api", (req, res, next) => {
  if (!databaseReady || mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message: readinessMessage || "MongoDB connection is unavailable.",
    });
  }
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/state", stateRoutes);

app.use((error, req, res, next) => {
  console.error("API error:", error.message);
  if (error.code === 11000) {
    return res.status(409).json({ message: "An account with this email already exists." });
  }
  res.status(error.status || 500).json({
    message: error.status ? error.message : "The server could not complete the request.",
  });
});

const startServer = async () => {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    readinessMessage = "JWT_SECRET must be set to at least 32 characters in server/.env.";
    console.error(readinessMessage);
    return;
  }

  try {
    await connectDB();
    await seedAdmin();
    databaseReady = true;
    readinessMessage = "";
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    readinessMessage = "Database setup failed. Check MONGO_URI, Atlas network access, and Admin credentials in server/.env, then restart the server.";
  }
};

startServer().catch((error) => {
  console.error("Failed to start server:", error.message);
  process.exitCode = 1;
});