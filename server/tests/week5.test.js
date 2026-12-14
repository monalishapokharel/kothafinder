import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

process.env.JWT_SECRET = "test-secret";

const db = vi.hoisted(() => ({
  listing: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
  favourite: { findMany: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  message: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
  user: { findUnique: vi.fn(), groupBy: vi.fn(), count: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  facility: { findMany: vi.fn() },
  $transaction: vi.fn((ops) => Promise.all(ops)),
}));
vi.mock("../src/db.js", () => ({ prisma: db }));

const { app } = await import("../src/app.js");

const cookie = (id, role) => `token=${jwt.sign({ id, role }, process.env.JWT_SECRET)}`;
const OWNER = cookie(1, "owner");
const RENTER = cookie(3, "renter");
const STRANGER = cookie(4, "renter");
const ADMIN = cookie(9, "admin");
const listing = (over = {}) => ({ id: 7, ownerId: 1, title: "Sunny room", status: "approved", ...over });

beforeEach(() => vi.clearAllMocks());

describe("favourites", () => {
  it("needs login", async () => {
    expect((await request(app).get("/api/favourites")).status).toBe(401);
  });

  it("saves approved listings only", async () => {
    db.listing.findUnique.mockResolvedValue(listing());
    expect((await request(app).put("/api/favourites/7").set("Cookie", RENTER)).status).toBe(204);
    expect(db.favourite.upsert.mock.calls[0][0].create).toEqual({ userId: 3, listingId: 7 });

    db.listing.findUnique.mockResolvedValue(listing({ status: "pending" }));
    expect((await request(app).put("/api/favourites/7").set("Cookie", RENTER)).status).toBe(404);
  });

  it("removes only the caller's favourite", async () => {
    await request(app).delete("/api/favourites/7").set("Cookie", RENTER);
    expect(db.favourite.deleteMany.mock.calls[0][0].where).toEqual({ userId: 3, listingId: 7 });
  });
});

describe("messages", () => {
  it("sends a renter's message to the owner", async () => {
    db.listing.findUnique.mockResolvedValue(listing());
    db.message.create.mockImplementation(async ({ data }) => ({ id: 1, ...data }));
    const res = await request(app).post("/api/messages").set("Cookie", RENTER)
      .send({ listingId: 7, body: "Is it still free?", receiverId: 99 });
    expect(res.status).toBe(201);
    expect(db.message.create.mock.calls[0][0].data).toEqual({ listingId: 7, senderId: 3, receiverId: 1, body: "Is it still free?" });
  });

  it("refuses messages about pending listings and empty bodies", async () => {
    db.listing.findUnique.mockResolvedValue(listing({ status: "pending" }));
    expect((await request(app).post("/api/messages").set("Cookie", RENTER).send({ listingId: 7, body: "hi" })).status).toBe(404);
    expect((await request(app).post("/api/messages").set("Cookie", RENTER).send({ listingId: 7, body: "  " })).status).toBe(400);
  });

  it("lets the owner reply only to someone who wrote first", async () => {
    db.listing.findUnique.mockResolvedValue(listing());
    db.message.findFirst.mockResolvedValue(null);
    const cold = await request(app).post("/api/messages").set("Cookie", OWNER).send({ listingId: 7, receiverId: 4, body: "hello" });
    expect(cold.status).toBe(400);

    db.message.findFirst.mockResolvedValue({ id: 1 });
    db.message.create.mockImplementation(async ({ data }) => ({ id: 2, ...data }));
    const reply = await request(app).post("/api/messages").set("Cookie", OWNER).send({ listingId: 7, receiverId: 3, body: "Yes" });
    expect(reply.status).toBe(201);
    expect(db.message.create.mock.calls[0][0].data.receiverId).toBe(3);
  });

  it("groups threads per listing and person with unread counts", async () => {
    const sender = { id: 3, name: "Asha" }, receiver = { id: 1, name: "Hari" };
    const l = { id: 7, title: "Sunny room" };
    db.message.findMany.mockResolvedValue([
      { listingId: 7, senderId: 3, receiverId: 1, sender, receiver, listing: l, body: "2nd", readAt: null, createdAt: new Date() },
      { listingId: 7, senderId: 3, receiverId: 1, sender, receiver, listing: l, body: "1st", readAt: null, createdAt: new Date() },
    ]);
    const res = await request(app).get("/api/messages/threads").set("Cookie", OWNER);
    expect(res.body.threads).toHaveLength(1);
    expect(res.body.threads[0]).toMatchObject({ with: { id: 3 }, unread: 2, last: { body: "2nd", mine: false } });
  });

  it("only returns messages between the caller and the other person", async () => {
    db.message.findMany.mockResolvedValue([]);
    db.listing.findUnique.mockResolvedValue(listing());
    db.user.findUnique.mockResolvedValue({ id: 3, name: "Asha" });
    await request(app).get("/api/messages/thread?listingId=7&with=3").set("Cookie", STRANGER);
    expect(db.message.findMany.mock.calls[0][0].where.OR).toEqual([
      { senderId: 4, receiverId: 3 },
      { senderId: 3, receiverId: 4 },
    ]);
  });
});

describe("admin", () => {
  it("is admin only", async () => {
    expect((await request(app).get("/api/admin/listings").set("Cookie", OWNER)).status).toBe(403);
  });

  it("approves, and requires a note to reject", async () => {
    db.listing.findUnique.mockResolvedValue(listing({ status: "pending" }));
    db.listing.update.mockImplementation(async ({ data }) => ({ ...listing(), ...data }));
    const ok = await request(app).patch("/api/admin/listings/7").set("Cookie", ADMIN).send({ status: "approved" });
    expect(ok.body.listing.status).toBe("approved");
    const noNote = await request(app).patch("/api/admin/listings/7").set("Cookie", ADMIN).send({ status: "rejected" });
    expect(noNote.status).toBe(400);
    const rej = await request(app).patch("/api/admin/listings/7").set("Cookie", ADMIN)
      .send({ status: "rejected", note: "Photos are blurry" });
    expect(rej.body.listing).toMatchObject({ status: "rejected", reviewNote: "Photos are blurry" });
  });

  it("returns stats", async () => {
    db.user.groupBy.mockResolvedValue([{ role: "renter", _count: { _all: 5 } }]);
    db.listing.groupBy.mockResolvedValue([{ status: "pending", _count: { _all: 2 } }]);
    db.message.count.mockResolvedValue(11);
    db.user.count.mockResolvedValue(0);
    const res = await request(app).get("/api/admin/stats").set("Cookie", ADMIN);
    expect(res.body).toEqual({ users: { renter: 5 }, listings: { pending: 2 }, messages: 11, demoLoaded: false });
  });
});

describe("demo data", () => {
  it("is admin only", async () => {
    expect((await request(app).post("/api/admin/demo").set("Cookie", OWNER)).status).toBe(403);
  });

  it("replaces old demo data with 4 demo users and 20 approved or rented listings", async () => {
    db.user.deleteMany.mockResolvedValue({ count: 4 });
    db.facility.findMany.mockResolvedValue([{ id: 1, name: "Water supply" }, { id: 3, name: "Wifi" }]);
    let id = 0;
    db.user.create.mockImplementation(async ({ data }) => ({ id: ++id, ...data }));
    db.listing.create = vi.fn(async ({ data }) => ({ id: 100 + id++, ...data }));
    db.favourite.createMany = vi.fn();
    db.message.createMany = vi.fn();

    const res = await request(app).post("/api/admin/demo").set("Cookie", ADMIN);
    expect(res.body).toEqual({ users: 4, listings: 20 });
    expect(db.user.deleteMany).toHaveBeenCalledWith({ where: { isDemo: true } });
    expect(db.user.create.mock.calls.every(([a]) => a.data.isDemo === true)).toBe(true);
    const listings = db.listing.create.mock.calls.map(([a]) => a.data);
    expect(listings.every((l) => ["approved", "rented"].includes(l.status))).toBe(true);
    expect(listings.every((l) => l.description.startsWith("Sample listing"))).toBe(true);
    // Only facilities that exist in the database are linked.
    expect(listings[0].facilities.create).toEqual([{ facilityId: 1 }, { facilityId: 3 }]);
  });
});
