import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();
router.use(requireAuth);

const sendSchema = z.object({
  listingId: z.number().int().positive(),
  receiverId: z.number().int().positive().optional(),
  body: z.string().trim().min(1, "Write a message").max(2000, "Message is too long"),
});

const person = { select: { id: true, name: true } };

// A renter writes to the listing's owner. The owner can only reply to
// people who have already written to them about that listing.
router.post("/", async (req, res) => {
  const parsed = sendSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { listingId, body } = parsed.data;
  const me = req.user.id;

  const listing = await prisma.listing.findUnique({ where: { id: listingId } });
  if (!listing) return res.status(404).json({ error: "Listing not found" });

  let receiverId;
  if (listing.ownerId === me) {
    receiverId = parsed.data.receiverId;
    const theyWrote =
      receiverId &&
      (await prisma.message.findFirst({ where: { listingId, senderId: receiverId, receiverId: me } }));
    if (!theyWrote) return res.status(400).json({ error: "You can only reply to people who messaged you" });
  } else {
    if (!["approved", "rented"].includes(listing.status)) {
      return res.status(404).json({ error: "Listing not found" });
    }
    receiverId = listing.ownerId;
  }

  const message = await prisma.message.create({ data: { listingId, senderId: me, receiverId, body } });
  res.status(201).json({ message });
});

// One thread per (listing, other person), newest first.
router.get("/threads", async (req, res) => {
  const me = req.user.id;
  const messages = await prisma.message.findMany({
    where: { OR: [{ senderId: me }, { receiverId: me }] },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: { sender: person, receiver: person, listing: { select: { id: true, title: true } } },
  });

  const threads = new Map();
  for (const m of messages) {
    const other = m.senderId === me ? m.receiver : m.sender;
    const key = `${m.listingId}:${other.id}`;
    if (!threads.has(key)) {
      threads.set(key, { listing: m.listing, with: other, last: { body: m.body, createdAt: m.createdAt, mine: m.senderId === me }, unread: 0 });
    }
    if (m.receiverId === me && !m.readAt) threads.get(key).unread += 1;
  }
  res.json({ threads: [...threads.values()] });
});

router.get("/unread-count", async (req, res) => {
  const count = await prisma.message.count({ where: { receiverId: req.user.id, readAt: null } });
  res.json({ count });
});

// Messages between me and one person about one listing; marks mine as read.
router.get("/thread", async (req, res) => {
  const listingId = Number(req.query.listingId);
  const other = Number(req.query.with);
  if (!Number.isInteger(listingId) || !Number.isInteger(other)) {
    return res.status(400).json({ error: "Missing listingId or with" });
  }
  const me = req.user.id;
  const where = {
    listingId,
    OR: [
      { senderId: me, receiverId: other },
      { senderId: other, receiverId: me },
    ],
  };
  const [messages, listing, person_] = await Promise.all([
    prisma.message.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.listing.findUnique({ where: { id: listingId }, select: { id: true, title: true, ownerId: true } }),
    prisma.user.findUnique({ where: { id: other }, ...person }),
  ]);
  if (!listing || !person_) return res.status(404).json({ error: "Conversation not found" });
  await prisma.message.updateMany({
    where: { listingId, senderId: other, receiverId: me, readAt: null },
    data: { readAt: new Date() },
  });
  res.json({
    listing: { id: listing.id, title: listing.title },
    with: person_,
    messages: messages.map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, mine: m.senderId === me })),
  });
});

export default router;
