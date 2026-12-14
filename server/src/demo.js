// Sample data for the public demo. Every demo user has is_demo = true, so the
// whole set can be removed (listings, photos, messages cascade) and reloaded.
import bcrypt from "bcrypt";

export const DEMO_PASSWORD = "demo1234";

export const DEMO_USERS = [
  { key: "renter", name: "Asha (demo renter)", email: "renter@demo.kothafinder.app", role: "renter" },
  { key: "owner", name: "Hari (demo owner)", email: "owner@demo.kothafinder.app", role: "owner", phone: "9800000001" },
  { key: "owner2", name: "Sita (demo owner)", email: "sita@demo.kothafinder.app", role: "owner", phone: "9800000002" },
  { key: "owner3", name: "Bikash (demo owner)", email: "bikash@demo.kothafinder.app", role: "owner", phone: "9800000003" },
];

// [area, lat, lng, type, rent, title, owner, facilities, status]
const ROWS = [
  ["Jhamsikhel", 27.6795, 85.306, "room", 12000, "Sunny room near Jhamsikhel chowk", "owner", ["Water supply", "Wifi", "Attached bathroom"]],
  ["Sanepa", 27.685, 85.303, "flat", 32000, "2BHK flat with balcony in Sanepa", "owner2", ["Water supply", "Parking", "Wifi", "Kitchen", "Balcony"]],
  ["Kupondole", 27.688, 85.317, "room", 9500, "Single room close to Kupondole bus stop", "owner3", ["Water supply", "Wifi"]],
  ["Pulchowk", 27.678, 85.316, "room", 11000, "Quiet room near Pulchowk campus", "owner", ["Water supply", "Wifi", "Furnished"]],
  ["Jawalakhel", 27.673, 85.314, "flat", 28000, "1BHK flat by Jawalakhel ground", "owner2", ["Water supply", "Kitchen", "Parking"]],
  ["Patan", 27.673, 85.325, "room", 8000, "Room in a traditional house near Patan Durbar Square", "owner3", ["Water supply"]],
  ["Satdobato", 27.659, 85.324, "house", 55000, "Whole house with garden in Satdobato", "owner", ["Water supply", "Parking", "Kitchen", "Balcony", "Pets allowed"]],
  ["Baneshwor", 27.6915, 85.342, "room", 10000, "Room for a student in New Baneshwor", "owner2", ["Water supply", "Wifi"]],
  ["Koteshwor", 27.678, 85.349, "flat", 22000, "2-room flat near Koteshwor chowk", "owner3", ["Water supply", "Kitchen", "Parking"]],
  ["Baluwatar", 27.728, 85.33, "flat", 45000, "Furnished 2BHK in Baluwatar", "owner", ["Water supply", "Parking", "Wifi", "Kitchen", "Furnished", "Balcony"]],
  ["Lazimpat", 27.722, 85.32, "room", 14000, "Bright room with attached bathroom in Lazimpat", "owner2", ["Water supply", "Wifi", "Attached bathroom"]],
  ["Maharajgunj", 27.739, 85.332, "room", 9000, "Room near Teaching Hospital, Maharajgunj", "owner3", ["Water supply", "Wifi"]],
  ["Thamel", 27.715, 85.311, "room", 16000, "Furnished room on a quiet lane off Thamel", "owner", ["Water supply", "Wifi", "Furnished"]],
  ["Boudha", 27.7215, 85.362, "flat", 26000, "1BHK flat a short walk from Boudha stupa", "owner2", ["Water supply", "Kitchen", "Balcony"]],
  ["Chabahil", 27.717, 85.347, "room", 8500, "Budget room in Chabahil", "owner3", ["Water supply"]],
  ["Kirtipur", 27.678, 85.278, "room", 7000, "Room for students near TU, Kirtipur", "owner", ["Water supply", "Wifi"]],
  ["Kalanki", 27.693, 85.281, "flat", 18000, "Flat near Kalanki on the ring road", "owner2", ["Water supply", "Parking", "Kitchen"]],
  ["Bhaktapur", 27.671, 85.429, "house", 40000, "3-storey house in Bhaktapur", "owner3", ["Water supply", "Parking", "Kitchen", "Balcony"]],
  ["Dhapasi", 27.748, 85.324, "flat", 20000, "Flat with mountain view in Dhapasi", "owner", ["Water supply", "Parking", "Balcony"]],
  ["Sinamangal", 27.695, 85.355, "room", 10500, "Room near the airport, Sinamangal", "owner2", ["Water supply", "Wifi", "Attached bathroom"]],
];

const RENTED = new Set([5, 14]);

const LALITPUR = ["Jhamsikhel", "Sanepa", "Kupondole", "Pulchowk", "Jawalakhel", "Patan", "Satdobato"];
const district = (area) => (area === "Bhaktapur" ? "Bhaktapur" : LALITPUR.includes(area) ? "Lalitpur" : "Kathmandu");

const describe = (type, area, facilities) =>
  `Sample listing for the KothaFinder demo, not a real ${type}.\n\n` +
  `A clean ${type} in ${area} with ${facilities.map((f) => f.toLowerCase()).join(", ")}. ` +
  `Close to shops, public transport and the main road. Suitable for students or working professionals.`;

export async function removeDemo(prisma) {
  const { count } = await prisma.user.deleteMany({ where: { isDemo: true } });
  return count;
}

export async function loadDemo(prisma) {
  await removeDemo(prisma);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const facilityIds = Object.fromEntries((await prisma.facility.findMany()).map((f) => [f.name, f.id]));

  const users = {};
  for (const u of DEMO_USERS) {
    users[u.key] = await prisma.user.create({
      data: { name: u.name, email: u.email, role: u.role, phone: u.phone ?? null, passwordHash, isDemo: true },
    });
  }

  const listings = [];
  for (const [i, [area, lat, lng, type, rentNpr, title, owner, facilities]] of ROWS.entries()) {
    const photo = (n) => `/demo/room-${String(n).padStart(2, "0")}.jpg`;
    const photos = [photo(i + 1), ...(i < 10 ? [photo(21 + i)] : [])];
    listings.push(
      await prisma.listing.create({
        data: {
          ownerId: users[owner].id,
          title,
          description: describe(type, area, facilities),
          type,
          rentNpr,
          area,
          address: `${area}, ${district(area)}`,
          lat,
          lng,
          contactPhone: DEMO_USERS.find((u) => u.key === owner).phone,
          status: RENTED.has(i) ? "rented" : "approved",
          photos: { create: photos.map((url, position) => ({ url, position })) },
          facilities: { create: facilities.filter((f) => facilityIds[f]).map((f) => ({ facilityId: facilityIds[f] })) },
        },
      })
    );
  }

  const renter = users.renter.id;
  await prisma.favourite.createMany({
    data: [0, 3, 10].map((i) => ({ userId: renter, listingId: listings[i].id })),
  });
  const first = listings[0];
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  await prisma.message.createMany({
    data: [
      { listingId: first.id, senderId: renter, receiverId: first.ownerId, createdAt: hourAgo, readAt: hourAgo,
        body: "Namaste! Is the room still available? Can I visit on Saturday?" },
      { listingId: first.id, senderId: first.ownerId, receiverId: renter, createdAt: new Date(),
        body: "Yes, it is. Saturday after 11am works. Call me when you reach the chowk." },
    ],
  });

  return { users: DEMO_USERS.length, listings: listings.length };
}
