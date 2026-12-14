import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, requireRole, readToken } from "../auth.js";

const router = Router();
export const MAX_PHOTOS = 8;

const listingSchema = z
  .object({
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
  lat: z.number().min(26.3).max(30.5).nullish(),
  lng: z.number().min(80).max(88.3).nullish(),
  facilityIds: z.array(z.number().int().positive()).max(20).default([]),
  photos: z.array(z.url()).max(MAX_PHOTOS, `Up to ${MAX_PHOTOS} photos`).default([]),
  })
  .refine((d) => (d.lat == null) === (d.lng == null), { message: "Set both latitude and longitude" });

const PAGE_SIZE = 12;
const searchSchema = z.object({
  area: z.string().trim().max(60).optional(),
  type: z.enum(["room", "flat", "house"]).optional(),
  minRent: z.coerce.number().int().min(0).optional(),
  maxRent: z.coerce.number().int().min(0).optional(),
  facilities: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0) : [])),
  sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

const ORDER = {
  newest: { createdAt: "desc" },
  price_asc: { rentNpr: "asc" },
  price_desc: { rentNpr: "desc" },
};

// Builds the Prisma where clause for public search (approved listings only).
export function searchWhere(q) {
  const where = { status: "approved" };
  // "Kathmandu" or "Lalitpur" is in the address, not the area (e.g. "Lazimpat"), so match both.
  if (q.area) {
    where.OR = [
      { area: { contains: q.area, mode: "insensitive" } },
      { address: { contains: q.area, mode: "insensitive" } },
    ];
  }
  if (q.type) where.type = q.type;
  if (q.minRent != null || q.maxRent != null) {
    where.rentNpr = {};
    if (q.minRent != null) where.rentNpr.gte = q.minRent;
    if (q.maxRent != null) where.rentNpr.lte = q.maxRent;
  }
  // A listing must have every selected facility.
  if (q.facilities.length) {
    where.AND = [...new Set(q.facilities)].map((facilityId) => ({ facilities: { some: { facilityId } } }));
  }
  return where;
}

// Nested data returned with every listing.
const include = {
  photos: { orderBy: { position: "asc" } },
  facilities: { include: { facility: true } },
  owner: { select: { id: true, name: true, isDemo: true } },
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
  lat: d.lat ?? null,
  lng: d.lng ?? null,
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

router.get("/", async (req, res) => {
  const parsed = searchSchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid search filters" });
  const q = parsed.data;
  const where = searchWhere(q);
  const [total, listings] = await prisma.$transaction([
    prisma.listing.count({ where }),
    prisma.listing.findMany({
      where,
      orderBy: [ORDER[q.sort], { id: "desc" }],
      skip: (q.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        photos: { orderBy: { position: "asc" }, take: 1 },
        facilities: { include: { facility: true } },
        owner: { select: { isDemo: true } },
      },
    }),
  ]);
  res.json({
    listings: listings.map(({ contactPhone, reviewNote, ...l }) => shape(l)),
    total,
    page: q.page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  });
});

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
  // The review note is only for the owner and admins.
  if (!isOwnerOrAdmin(viewer, listing)) out.reviewNote = null;
  const favourited =
    !!viewer &&
    !!(await prisma.favourite.findUnique({
      where: { userId_listingId: { userId: viewer.id, listingId: listing.id } },
    }));
  res.json({ listing: out, canEdit: isOwnerOrAdmin(viewer, listing), favourited });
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
        data: { ...fields(d), ...nested(d), ...(req.user.role === "admin" ? {} : { status: "pending", reviewNote: null }) },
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
