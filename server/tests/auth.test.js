import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import bcrypt from "bcrypt";

process.env.JWT_SECRET = "test-secret";

// In-memory stand-in for the users table.
let users = [];
vi.mock("../src/db.js", () => ({
  prisma: {
    user: {
      create: vi.fn(async ({ data }) => {
        if (users.some((u) => u.email === data.email)) {
          throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
        }
        const user = { id: users.length + 1, phone: null, createdAt: new Date(), ...data };
        users.push(user);
        return user;
      }),
      findUnique: vi.fn(async ({ where }) =>
        users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null
      ),
    },
  },
}));

const { app } = await import("../src/app.js");
const { requireRole } = await import("../src/auth.js");

beforeEach(() => {
  users = [];
});

const asha = { name: "Asha", email: "Asha@Example.com", password: "secret123" };

describe("POST /api/auth/signup", () => {
  it("creates a renter, sets an httpOnly cookie and hides the password hash", async () => {
    const res = await request(app).post("/api/auth/signup").send(asha);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: "Asha", email: "asha@example.com", role: "renter" });
    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(res.headers["set-cookie"][0]).toMatch(/token=.+HttpOnly/i);
    expect(await bcrypt.compare("secret123", users[0].passwordHash)).toBe(true);
  });

  it("allows owner but refuses admin sign-up", async () => {
    const owner = await request(app).post("/api/auth/signup").send({ ...asha, role: "owner" });
    expect(owner.body.user.role).toBe("owner");
    const admin = await request(app)
      .post("/api/auth/signup")
      .send({ ...asha, email: "x@example.com", role: "admin" });
    expect(admin.status).toBe(400);
  });

  it("rejects a bad email, short password and duplicate email", async () => {
    expect((await request(app).post("/api/auth/signup").send({ ...asha, email: "nope" })).status).toBe(400);
    expect((await request(app).post("/api/auth/signup").send({ ...asha, password: "short" })).status).toBe(400);
    await request(app).post("/api/auth/signup").send(asha);
    expect((await request(app).post("/api/auth/signup").send(asha)).status).toBe(409);
  });
});

describe("login, me and logout", () => {
  it("logs in, remembers the user, then logs out", async () => {
    await request(app).post("/api/auth/signup").send(asha);
    const agent = request.agent(app);

    const bad = await agent.post("/api/auth/login").send({ email: asha.email, password: "wrongpass" });
    expect(bad.status).toBe(401);

    const ok = await agent.post("/api/auth/login").send({ email: " ASHA@example.com ", password: "secret123" });
    expect(ok.status).toBe(200);

    const me = await agent.get("/api/auth/me");
    expect(me.body.user).toMatchObject({ email: "asha@example.com" });

    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/auth/me")).body).toEqual({ user: null });
  });

  it("returns user null for a forged cookie", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "token=not-a-real-token");
    expect(res.body).toEqual({ user: null });
  });
});

describe("requireRole", () => {
  const mini = express();
  mini.use(cookieParser());
  mini.get("/owner-only", requireRole("owner", "admin"), (req, res) => res.json({ ok: true }));

  it("returns 401 when logged out", async () => {
    expect((await request(mini).get("/owner-only")).status).toBe(401);
  });

  it("returns 403 for a renter and 200 for an owner", async () => {
    const renter = await request(app).post("/api/auth/signup").send(asha);
    const owner = await request(app)
      .post("/api/auth/signup")
      .send({ ...asha, email: "owner@example.com", role: "owner" });
    const cookieOf = (r) => r.headers["set-cookie"][0].split(";")[0];

    expect((await request(mini).get("/owner-only").set("Cookie", cookieOf(renter))).status).toBe(403);
    expect((await request(mini).get("/owner-only").set("Cookie", cookieOf(owner))).status).toBe(200);
  });
});
