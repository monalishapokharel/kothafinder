import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

// Mock the database so these tests run without Postgres.
vi.mock("../src/db.js", () => ({
  prisma: { $queryRaw: vi.fn() },
}));

const { prisma } = await import("../src/db.js");
const { app } = await import("../src/app.js");

beforeEach(() => vi.clearAllMocks());

describe("GET /api/health", () => {
  it("returns ok without touching the database", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe("GET /api/health/db", () => {
  it("returns ok when the database answers", async () => {
    prisma.$queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const res = await request(app).get("/api/health/db");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok" });
  });

  it("returns 503 when the database is down", async () => {
    prisma.$queryRaw.mockRejectedValue(new Error("connection refused"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(app).get("/api/health/db");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "error", db: "down" });
  });
});

describe("unknown API route", () => {
  it("returns 404 JSON", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });
});
