import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";

process.env.JWT_SECRET = "test-secret";
process.env.CLOUDINARY_CLOUD_NAME = "demo";
process.env.CLOUDINARY_API_KEY = "key123";
process.env.CLOUDINARY_API_SECRET = "shh";

const db = vi.hoisted(() => ({
  listing: { create: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), update: vi.fn(), delete: vi.fn() },
  listingPhoto: { deleteMany: vi.fn() },
  listingFacility: { deleteMany: vi.fn() },
  facility: { findMany: vi.fn() },
  favourite: { findUnique: vi.fn() },
  $transaction: vi.fn((ops) => Promise.all(ops)),
}));
vi.mock("../src/db.js", () => ({ prisma: db }));

const { app } = await import("../src/app.js");

const cookie = (id, role) => `token=${jwt.sign({ id, role }, process.env.JWT_SECRET)}`;
const OWNER = cookie(1, "owner");
const OTHER_OWNER = cookie(2, "owner");
const RENTER = cookie(3, "renter");
const ADMIN = cookie(9, "admin");

const photo = "https://res.cloudinary.com/demo/image/upload/v1/kothafinder/a.jpg";
const body = {
  title: "Sunny room in Jhamsikhel",
  description: "Quiet room on the second floor, close to the main road and shops.",
  type: "room",
  rentNpr: "12000",
  area: "Jhamsikhel",
  address: "Jhamsikhel-3, Lalitpur",
  facilityIds: [1, 3],
  photos: [photo],
};

const stored = (over = {}) => ({
  id: 7,
  ownerId: 1,
  status: "pending",
  ...body,
  rentNpr: 12000,
  contactPhone: "9800000000",
  photos: [{ url: photo, position: 0 }],
  facilities: [{ facility: { id: 1, name: "Water supply" } }],
  owner: { id: 1, name: "Hari" },
  ...over,
});

beforeEach(() => vi.clearAllMocks());

describe("POST /api/listings", () => {
  it("needs an owner or admin", async () => {
    expect((await request(app).post("/api/listings").send(body)).status).toBe(401);
    expect((await request(app).post("/api/listings").set("Cookie", RENTER).send(body)).status).toBe(403);
  });

  it("rejects bad input with a readable message", async () => {
    const res = await request(app).post("/api/listings").set("Cookie", OWNER).send({ ...body, rentNpr: 50 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/at least NPR 1,000/);
  });

  it("rejects photos that are not on our Cloudinary account", async () => {
    const res = await request(app)
      .post("/api/listings")
      .set("Cookie", OWNER)
      .send({ ...body, photos: ["https://evil.example.com/x.jpg"] });
    expect(res.status).toBe(400);
  });

  it("creates a pending listing owned by the caller", async () => {
    db.listing.create.mockResolvedValue(stored());
    const res = await request(app).post("/api/listings").set("Cookie", OWNER).send(body);
    expect(res.status).toBe(201);
    const { data } = db.listing.create.mock.calls[0][0];
    expect(data).toMatchObject({ ownerId: 1, rentNpr: 12000, title: body.title });
    expect(data).not.toHaveProperty("status");
    expect(data.photos.create).toEqual([{ url: photo, position: 0 }]);
    expect(res.body.listing.photos).toEqual([photo]);
    expect(res.body.listing.facilities).toEqual([{ id: 1, name: "Water supply" }]);
  });
});

describe("GET /api/listings/:id", () => {
  it("hides pending listings from the public but shows them to the owner", async () => {
    db.listing.findUnique.mockResolvedValue(stored());
    expect((await request(app).get("/api/listings/7")).status).toBe(404);
    expect((await request(app).get("/api/listings/7").set("Cookie", RENTER)).status).toBe(404);
    const own = await request(app).get("/api/listings/7").set("Cookie", OWNER);
    expect(own.status).toBe(200);
    expect(own.body.canEdit).toBe(true);
  });

  it("shows approved listings to everyone, phone only when logged in", async () => {
    db.listing.findUnique.mockResolvedValue(stored({ status: "approved" }));
    const anon = await request(app).get("/api/listings/7");
    expect(anon.status).toBe(200);
    expect(anon.body.listing.contactPhone).toBeNull();
    const renter = await request(app).get("/api/listings/7").set("Cookie", RENTER);
    expect(renter.body.listing.contactPhone).toBe("9800000000");
    expect(renter.body.canEdit).toBe(false);
  });

  it("returns 404 for a bad id", async () => {
    expect((await request(app).get("/api/listings/abc")).status).toBe(404);
  });
});

describe("PATCH and DELETE /api/listings/:id", () => {
  it("blocks other owners", async () => {
    db.listing.findUnique.mockResolvedValue(stored());
    expect((await request(app).patch("/api/listings/7").set("Cookie", OTHER_OWNER).send(body)).status).toBe(403);
    expect((await request(app).delete("/api/listings/7").set("Cookie", OTHER_OWNER)).status).toBe(403);
    expect(db.listing.delete).not.toHaveBeenCalled();
  });

  it("sends an owner's edit back to pending, but not an admin's", async () => {
    db.listing.findUnique.mockResolvedValue(stored({ status: "approved" }));
    db.listing.update.mockResolvedValue(stored());
    await request(app).patch("/api/listings/7").set("Cookie", OWNER).send(body);
    expect(db.listing.update.mock.calls[0][0].data).toMatchObject({ status: "pending", reviewNote: null });
    await request(app).patch("/api/listings/7").set("Cookie", ADMIN).send(body);
    expect(db.listing.update.mock.calls[1][0].data).not.toHaveProperty("status");
  });

  it("marks an approved listing as rented, but not a pending one", async () => {
    db.listing.findUnique.mockResolvedValue(stored({ status: "approved" }));
    db.listing.update.mockResolvedValue(stored({ status: "rented" }));
    const ok = await request(app).patch("/api/listings/7").set("Cookie", OWNER).send({ rented: true });
    expect(ok.status).toBe(200);
    expect(db.listing.update.mock.calls[0][0].data).toEqual({ status: "rented" });

    db.listing.findUnique.mockResolvedValue(stored({ status: "pending" }));
    const bad = await request(app).patch("/api/listings/7").set("Cookie", OWNER).send({ rented: true });
    expect(bad.status).toBe(400);
  });

  it("lets the owner delete", async () => {
    db.listing.findUnique.mockResolvedValue(stored());
    expect((await request(app).delete("/api/listings/7").set("Cookie", OWNER)).status).toBe(204);
  });
});

describe("POST /api/uploads/sign", () => {
  it("returns a valid Cloudinary signature for owners only", async () => {
    expect((await request(app).post("/api/uploads/sign").set("Cookie", RENTER)).status).toBe(403);
    const res = await request(app).post("/api/uploads/sign").set("Cookie", OWNER);
    expect(res.status).toBe(200);
    const { timestamp, signature, cloudName, apiKey } = res.body;
    const expected = crypto
      .createHash("sha1")
      .update(`allowed_formats=jpg,jpeg,png,webp&folder=kothafinder&timestamp=${timestamp}shh`)
      .digest("hex");
    expect({ signature, cloudName, apiKey }).toEqual({ signature: expected, cloudName: "demo", apiKey: "key123" });
    expect(JSON.stringify(res.body)).not.toContain("shh");
  });
});

describe("GET /api/listings (search)", () => {
  it("searches approved listings with filters, sort and paging", async () => {
    db.listing.count.mockResolvedValue(13);
    db.listing.findMany.mockResolvedValue([stored({ status: "approved" })]);
    const res = await request(app).get(
      "/api/listings?area=jhamsi&type=room&minRent=5000&maxRent=20000&facilities=1,3&sort=price_asc&page=2"
    );
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 13, page: 2, pages: 2 });
    expect(res.body.listings[0]).not.toHaveProperty("contactPhone");
    const args = db.listing.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      status: "approved",
      OR: [
        { area: { contains: "jhamsi", mode: "insensitive" } },
        { address: { contains: "jhamsi", mode: "insensitive" } },
      ],
      type: "room",
      rentNpr: { gte: 5000, lte: 20000 },
      AND: [{ facilities: { some: { facilityId: 1 } } }, { facilities: { some: { facilityId: 3 } } }],
    });
    expect(args.orderBy[0]).toEqual({ rentNpr: "asc" });
    expect(args.skip).toBe(12);
  });

  it("rejects bad filters", async () => {
    expect((await request(app).get("/api/listings?sort=random")).status).toBe(400);
  });
});

describe("listing location", () => {
  it("accepts a pin inside Nepal and rejects one outside or half set", async () => {
    db.listing.create.mockResolvedValue(stored());
    const ok = await request(app).post("/api/listings").set("Cookie", OWNER).send({ ...body, lat: 27.68, lng: 85.31 });
    expect(ok.status).toBe(201);
    expect(db.listing.create.mock.calls[0][0].data).toMatchObject({ lat: 27.68, lng: 85.31 });
    const far = await request(app).post("/api/listings").set("Cookie", OWNER).send({ ...body, lat: 51.5, lng: -0.1 });
    expect(far.status).toBe(400);
    const half = await request(app).post("/api/listings").set("Cookie", OWNER).send({ ...body, lat: 27.68 });
    expect(half.status).toBe(400);
  });
});
