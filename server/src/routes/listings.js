import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireRole, readToken } from "../auth.js";

const router = Router();
export const MAX_PHOTOS = 8;

const listingSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters").max(100, "Title is too long"),
  description: z
    .string()
    .trim()
    .min(20, "Description must be at least 20 characters")
    .max(3000, "Description is too long"),
  type: z.enum(["room", "flat", "house"], { error: "Choose room, flat or house" }),
  rentNpr: z.coerce
    .number({ error: "Enter the monthly rent" })
    .int("Rent must be a whole number")
    .min(1000, "Rent must be at least NPR 1,000")
    .max(1000000, "Rent is too high"),
  area: z.string().trim().min(2, "Enter the area").max(60),
  address: z.string().trim().min(3, "Enter the address").max(200),
  contactPhone: z.string().trim().max(20).nullish(),
  facilityIds: z.array(z.number().int().positive()).max(20).default([]),
  photos: z.array(z.url()).max(MAX_PHOTOS, `Up to ${MAX_PHOTOS} photos`).default([]),
});

// Nested data returned with every listing.
const include = {
  photos: { orderBy: { position: "asc" } },
  facilities: { include: { facility: true } },
  owner: { select: { id: true, name: true } },
};

const shape = (l) => ({
  ...l,
  photos: l.photos.map((p) => p.url),
  facilities: l.facilities.map((f) => f.facility),
});

const isOwnerOrAdmin = (user, listing) =>
  !!user && (user.role === "admin" || user.id === listing.ownerId);

// Validates the body; sends a 400 and returns null when it is invalid.
function parseListing(body, res) {
  const result = listingSchema.safeParse(body ?? {});
  if (!result.success) {
    res.status(400).json({ error: result.error.issues[0].message });
    return null;
  }
  const prefix = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`;
  if (result.data.photos.some((url) => !url.startsWith(prefix))) {
    res.status(400).json({ error: "Photos must be uploaded through KothaFinder" });
    return null;
  }
  return result.data;
}

const fields = (d) => ({
  title: d.title,
  description: d.description,
  type: d.type,
  rentNpr: d.rentNpr,
  area: d.area,
  address: d.address,
  contactPhone: d.contactPhone || null,
});

const nested = (d) => ({
  photos: { create: d.photos.map((url, position) => ({ url, position })) },
  facilities: { create: [...new Set(d.facilityIds)].map((facilityId) => ({ facilityId })) },
});

// Unknown facility ids fail the foreign key (P2003).
function handleDbError(err, res) {
  if (err.code === "P2003") return res.status(400).json({ error: "Unknown facility" });
  throw err;
}

const findListing = (id) =>
  Number.isInteger(id) && id > 0 ? prisma.listing.findUnique({ where: { id }, include }) : null;

export async function listFacilities(req, res) {
  res.json({ facilities: await prisma.facility.findMany({ orderBy: { id: "asc" } }) });
}

router.post("/", requireRole("owner", "admin"), async (req, res) => {
  const d = parseListing(req.body, res);
  if (!d) return;
  try {
    const listing = await prisma.listing.create({
      data: { ...fields(d), ownerId: req.user.id, ...nested(d) },
      include,
    });
    res.status(201).json({ listing: shape(listing) });
  } catch (err) {
    handleDbError(err, res);
  }
});

router.get("/mine", requireRole("owner", "admin"), async (req, res) => {
  const listings = await prisma.listing.findMany({
    where: { ownerId: req.user.id },
    orderBy: { createdAt: "desc" },
    include,
  });
  res.json({ listings: listings.map(shape) });
});

// Approved and rented listings are public; pending and rejected ones
// are visible only to their owner and admins.
router.get("/:id", async (req, res) => {
  const listing = await findListing(Number(req.params.id));
  const viewer = readToken(req);
  const isPublic = listing && ["approved", "rented"].includes(listing.status);
  if (!listing || (!isPublic && !isOwnerOrAdmin(viewer, listing))) {
    return res.status(404).json({ error: "Listing not found" });
  }
  const out = shape(listing);
  // Phone numbers are shown to logged-in users only, to limit scraping.
  if (!viewer) out.contactPhone = null;
  res.json({ listing: out, canEdit: isOwnerOrAdmin(viewer, listing) });
});

router.patch("/:id", requireAuth, async (req, res) => {
  const listing = await findListing(Number(req.params.id));
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  if (!isOwnerOrAdmin(req.user, listing)) return res.status(403).json({ error: "Not allowed" });

  // { rented: true|false } only flips between approved and rented.
  if (typeof req.body?.rented === "boolean" && Object.keys(req.body).length === 1) {
    if (!["approved", "rented"].includes(listing.status)) {
      return res.status(400).json({ error: "Only approved listings can be marked as rented" });
    }
    const updated = await prisma.listing.update({
      where: { id: listing.id },
      data: { status: req.body.rented ? "rented" : "approved" },
      include,
    });
    return res.json({ listing: shape(updated) });
  }

  const d = parseListing(req.body, res);
  if (!d) return;
  try {
    const [, , updated] = await prisma.$transaction([
      prisma.listingPhoto.deleteMany({ where: { listingId: listing.id } }),
      prisma.listingFacility.deleteMany({ where: { listingId: listing.id } }),
      prisma.listing.update({
        where: { id: listing.id },
        // An owner's edit goes back to the admin for review.
        data: { ...fields(d), ...nested(d), ...(req.user.role === "admin" ? {} : { status: "pending" }) },
        include,
      }),
    ]);
    res.json({ listing: shape(updated) });
  } catch (err) {
    handleDbError(err, res);
  }
});

router.delete("/:id", requireAuth, async (req, res) => {
  const listing = await findListing(Number(req.params.id));
  if (!listing) return res.status(404).json({ error: "Listing not found" });
  if (!isOwnerOrAdmin(req.user, listing)) return res.status(403).json({ error: "Not allowed" });
  await prisma.listing.delete({ where: { id: listing.id } });
  res.status(204).end();
});

export default router;
