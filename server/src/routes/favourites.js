import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();
router.use(requireAuth);

const listingId = (req) => Number(req.params.listingId);

router.get("/", async (req, res) => {
  const favs = await prisma.favourite.findMany({
    where: { userId: req.user.id, listing: { status: { in: ["approved", "rented"] } } },
    orderBy: { createdAt: "desc" },
    include: {
      listing: {
        include: { photos: { orderBy: { position: "asc" }, take: 1 }, facilities: { include: { facility: true } } },
      },
    },
  });
  res.json({
    listings: favs.map(({ listing: { contactPhone, ...l } }) => ({
      ...l,
      photos: l.photos.map((p) => p.url),
      facilities: l.facilities.map((f) => f.facility),
    })),
  });
});

router.put("/:listingId", async (req, res) => {
  const id = listingId(req);
  const listing = Number.isInteger(id) ? await prisma.listing.findUnique({ where: { id } }) : null;
  if (!listing || !["approved", "rented"].includes(listing.status)) {
    return res.status(404).json({ error: "Listing not found" });
  }
  await prisma.favourite.upsert({
    where: { userId_listingId: { userId: req.user.id, listingId: id } },
    create: { userId: req.user.id, listingId: id },
    update: {},
  });
  res.status(204).end();
});

router.delete("/:listingId", async (req, res) => {
  await prisma.favourite.deleteMany({ where: { userId: req.user.id, listingId: listingId(req) || 0 } });
  res.status(204).end();
});

export default router;
