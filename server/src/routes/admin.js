import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireRole } from "../auth.js";
import { loadDemo, removeDemo } from "../demo.js";

const router = Router();
router.use(requireRole("admin"));

const STATUSES = ["pending", "approved", "rejected", "rented"];

router.get("/stats", async (req, res) => {
  const [users, listings, messages, demoUsers] = await prisma.$transaction([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true }, orderBy: { role: "asc" } }),
    prisma.listing.groupBy({ by: ["status"], _count: { _all: true }, orderBy: { status: "asc" } }),
    prisma.message.count(),
    prisma.user.count({ where: { isDemo: true } }),
  ]);
  const toMap = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], r._count._all]));
  res.json({ users: toMap(users, "role"), listings: toMap(listings, "status"), messages, demoLoaded: demoUsers > 0 });
});

router.get("/listings", async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : "pending";
  const listings = await prisma.listing.findMany({
    where: { status },
    // Oldest first for the review queue, newest first otherwise.
    orderBy: { createdAt: status === "pending" ? "asc" : "desc" },
    take: 100,
    include: {
      photos: { orderBy: { position: "asc" }, take: 1 },
      owner: { select: { id: true, name: true, email: true } },
    },
  });
  res.json({ listings: listings.map((l) => ({ ...l, photos: l.photos.map((p) => p.url) })) });
});

const reviewSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(500).optional(),
});

router.patch("/listings/:id", async (req, res) => {
  const parsed = reviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: "Choose approve or reject" });
  const { status, note } = parsed.data;
  if (status === "rejected" && !note) {
    return res.status(400).json({ error: "Tell the owner why it was rejected" });
  }
  const id = Number(req.params.id);
  const exists = Number.isInteger(id) && (await prisma.listing.findUnique({ where: { id } }));
  if (!exists) return res.status(404).json({ error: "Listing not found" });
  const listing = await prisma.listing.update({
    where: { id },
    data: { status, reviewNote: status === "rejected" ? note : null },
  });
  res.json({ listing });
});

// Load (or reset) the sample listings and demo accounts.
router.post("/demo", async (req, res) => {
  res.json(await loadDemo(prisma));
});

router.delete("/demo", async (req, res) => {
  res.json({ removedUsers: await removeDemo(prisma) });
});

export default router;
