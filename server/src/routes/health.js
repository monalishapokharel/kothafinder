import { Router } from "express";
import { prisma } from "../db.js";

const router = Router();

// Liveness: used by Render's health check. Does not touch the database.
router.get("/", (req, res) => {
  res.json({ status: "ok" });
});

// Readiness: confirms the API can reach Postgres.
router.get("/db", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "ok" });
  } catch (err) {
    console.error("DB health check failed:", err.message);
    res.status(503).json({ status: "error", db: "down" });
  }
});

export default router;
