// End-to-end flow against a real PostgreSQL database (no mocks).
// Runs only when E2E_DATABASE_URL is set, e.g.:
//   E2E_DATABASE_URL=postgresql://postgres@localhost:5432/kf_e2e npm test
// The database must have all migrations applied and will be emptied first.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

const url = process.env.E2E_DATABASE_URL;

describe.skipIf(!url)("full renter / owner / admin flow", () => {
  let app, prisma;
  const owner = request.agent;
  let ownerA, renterA, adminA, otherOwnerA, anon;
  let listingId;
  const photo = "https://res.cloudinary.com/e2ecloud/image/upload/v1/kothafinder/room.jpg";

  const listing = {
    title: "Bright room in Lazimpat",
    description: "Second floor room with morning sun, close to the main road and shops.",
    type: "room",
    rentNpr: 14000,
    area: "Lazimpat",
    address: "Lazimpat, Kathmandu",
    contactPhone: "9800000099",
    lat: 27.722,
    lng: 85.32,
    photos: [photo],
    facilityIds: [],
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET = "e2e-secret";
    process.env.CLOUDINARY_CLOUD_NAME = "e2ecloud";
    ({ app } = await import("../src/app.js"));
    ({ prisma } = await import("../src/db.js"));
    await prisma.$executeRawUnsafe(
      'TRUNCATE messages, favourites, listing_photos, listing_facilities, listings, users RESTART IDENTITY CASCADE'
    );
    ownerA = owner(app);
    renterA = owner(app);
    adminA = owner(app);
    otherOwnerA = owner(app);
    anon = request(app);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("signs up an owner, a renter, another owner and an admin", async () => {
    const sign = (agent, name, email, role) =>
      agent.post("/api/auth/signup").send({ name, email, password: "password123", role });
    expect((await sign(ownerA, "Hari", "hari@e2e.test", "owner")).status).toBe(201);
    expect((await sign(renterA, "Asha", "asha@e2e.test", "renter")).status).toBe(201);
    expect((await sign(otherOwnerA, "Ram", "ram@e2e.test", "owner")).status).toBe(201);
    expect((await sign(adminA, "Mona", "mona@e2e.test", "admin")).status).toBe(400);
    expect((await sign(adminA, "Mona", "mona@e2e.test", "renter")).status).toBe(201);
    // Same as the SQL in the README, then log in again for the new role.
    await prisma.user.update({ where: { email: "mona@e2e.test" }, data: { role: "admin" } });
    await adminA.post("/api/auth/logout");
    const login = await adminA.post("/api/auth/login").send({ email: "MONA@e2e.test", password: "password123" });
    expect(login.body.user.role).toBe("admin");
  });

  it("owner posts a listing that stays hidden until approved", async () => {
    const fac = (await anon.get("/api/facilities")).body.facilities;
    expect(fac).toHaveLength(8);
    listing.facilityIds = fac.filter((f) => ["Water supply", "Wifi"].includes(f.name)).map((f) => f.id);

    expect((await renterA.post("/api/listings").send(listing)).status).toBe(403);
    const res = await ownerA.post("/api/listings").send(listing);
    expect(res.status).toBe(201);
    expect(res.body.listing).toMatchObject({ status: "pending", lat: 27.722, photos: [photo] });
    expect(res.body.listing.facilities.map((f) => f.name).sort()).toEqual(["Water supply", "Wifi"]);
    listingId = res.body.listing.id;

    expect((await anon.get(`/api/listings/${listingId}`)).status).toBe(404);
    expect((await renterA.get(`/api/listings/${listingId}`)).status).toBe(404);
    expect((await ownerA.get(`/api/listings/${listingId}`)).body.canEdit).toBe(true);
    expect((await anon.get("/api/listings")).body.total).toBe(0);
    expect((await ownerA.get("/api/listings/mine")).body.listings).toHaveLength(1);
  });

  it("admin rejects with a reason, owner edits, admin approves", async () => {
    expect((await renterA.get("/api/admin/listings")).status).toBe(403);
    const queue = await adminA.get("/api/admin/listings?status=pending");
    expect(queue.body.listings.map((l) => l.id)).toEqual([listingId]);

    expect((await adminA.patch(`/api/admin/listings/${listingId}`).send({ status: "rejected" })).status).toBe(400);
    await adminA.patch(`/api/admin/listings/${listingId}`).send({ status: "rejected", note: "Add more photos" });
    const seen = await ownerA.get(`/api/listings/${listingId}`);
    expect(seen.body.listing).toMatchObject({ status: "rejected", reviewNote: "Add more photos" });

    expect((await otherOwnerA.patch(`/api/listings/${listingId}`).send(listing)).status).toBe(403);
    const edited = await ownerA.patch(`/api/listings/${listingId}`).send({ ...listing, photos: [photo, photo + "?2"] });
    expect(edited.body.listing).toMatchObject({ status: "pending", reviewNote: null });

    const ok = await adminA.patch(`/api/admin/listings/${listingId}`).send({ status: "approved" });
    expect(ok.body.listing.status).toBe("approved");
  });

  it("renter finds it by area, by district and with filters", async () => {
    const total = async (qs) => (await anon.get(`/api/listings?${qs}`)).body.total;
    expect(await total("area=lazimpat")).toBe(1);
    expect(await total("area=Kathmandu")).toBe(1);
    expect(await total("area=Lalitpur")).toBe(0);
    expect(await total("minRent=10000&maxRent=15000&type=room")).toBe(1);
    expect(await total("minRent=20000")).toBe(0);
    expect(await total(`facilities=${listing.facilityIds.join(",")}`)).toBe(1);
    const all = await prisma.facility.findMany();
    const parking = all.find((f) => f.name === "Parking").id;
    expect(await total(`facilities=${parking}`)).toBe(0);

    const pub = await anon.get(`/api/listings/${listingId}`);
    expect(pub.body.listing.contactPhone).toBeNull();
    expect((await renterA.get(`/api/listings/${listingId}`)).body.listing.contactPhone).toBe("9800000099");
  });

  it("renter saves it and messages the owner; owner replies", async () => {
    expect((await renterA.put(`/api/favourites/${listingId}`)).status).toBe(204);
    expect((await renterA.put(`/api/favourites/${listingId}`)).status).toBe(204); // twice is fine
    expect((await renterA.get("/api/favourites")).body.listings).toHaveLength(1);
    expect((await renterA.get(`/api/listings/${listingId}`)).body.favourited).toBe(true);

    expect((await otherOwnerA.post("/api/messages").send({ listingId, body: "hi" })).status).toBe(201);
    const sent = await renterA.post("/api/messages").send({ listingId, body: "Is it free from next month?" });
    expect(sent.status).toBe(201);

    expect((await ownerA.get("/api/messages/unread-count")).body.count).toBe(2);
    const threads = (await ownerA.get("/api/messages/threads")).body.threads;
    expect(threads).toHaveLength(2);
    const asha = threads.find((t) => t.with.name === "Asha");
    expect(asha.unread).toBe(1);

    const thread = await ownerA.get(`/api/messages/thread?listingId=${listingId}&with=${asha.with.id}`);
    expect(thread.body.messages.map((m) => m.body)).toEqual(["Is it free from next month?"]);
    expect((await ownerA.get("/api/messages/unread-count")).body.count).toBe(1);

    const reply = await ownerA.post("/api/messages").send({ listingId, receiverId: asha.with.id, body: "Yes, from the 1st." });
    expect(reply.status).toBe(201);
    const ashaId = asha.with.id;
    const renterView = await renterA.get(`/api/messages/thread?listingId=${listingId}&with=${reply.body.message.senderId}`);
    expect(renterView.body.messages.map((m) => [m.mine, m.body])).toEqual([
      [true, "Is it free from next month?"],
      [false, "Yes, from the 1st."],
    ]);
    // The other owner cannot read Asha's conversation.
    const peek = await otherOwnerA.get(`/api/messages/thread?listingId=${listingId}&with=${ashaId}`);
    expect(peek.body.messages).toEqual([]);
  });

  it("owner marks it rented and available again", async () => {
    await ownerA.patch(`/api/listings/${listingId}`).send({ rented: true });
    expect((await anon.get("/api/listings")).body.total).toBe(0);
    expect((await anon.get(`/api/listings/${listingId}`)).status).toBe(200);
    expect((await renterA.get("/api/favourites")).body.listings[0].status).toBe("rented");
    await ownerA.patch(`/api/listings/${listingId}`).send({ rented: false });
    expect((await anon.get("/api/listings")).body.total).toBe(1);
  });

  it("admin loads, resets and removes demo data without touching real data", async () => {
    expect((await adminA.post("/api/admin/demo")).body).toEqual({ users: 4, listings: 20 });
    expect((await adminA.post("/api/admin/demo")).body).toEqual({ users: 4, listings: 20 }); // reset
    expect((await anon.get("/api/listings")).body.total).toBe(19); // 18 demo + 1 real, 2 rented hidden
    expect((await anon.get("/api/listings?area=Kathmandu")).body.total).toBeGreaterThan(5);
    const stats = (await adminA.get("/api/admin/stats")).body;
    expect(stats.demoLoaded).toBe(true);

    const demo = request.agent(app);
    const login = await demo.post("/api/auth/login").send({ email: "renter@demo.kothafinder.app", password: "demo1234" });
    expect(login.status).toBe(200);
    expect((await demo.get("/api/favourites")).body.listings).toHaveLength(3);
    expect((await demo.get("/api/messages/threads")).body.threads).toHaveLength(1);

    await adminA.delete("/api/admin/demo");
    expect((await anon.get("/api/listings")).body.total).toBe(1);
    expect((await demo.get("/api/auth/me")).body.user).toBeNull();
  });

  it("owner deletes the listing; saves and messages go with it", async () => {
    expect((await renterA.delete(`/api/listings/${listingId}`)).status).toBe(403);
    expect((await ownerA.delete(`/api/listings/${listingId}`)).status).toBe(204);
    expect((await renterA.get("/api/favourites")).body.listings).toEqual([]);
    expect((await renterA.get("/api/messages/threads")).body.threads).toEqual([]);
    await renterA.post("/api/auth/logout");
    expect((await renterA.get("/api/auth/me")).body.user).toBeNull();
  });
});
