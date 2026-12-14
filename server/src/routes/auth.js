import { Router } from "express";
import bcrypt from "bcrypt";
import { prisma } from "../db.js";
import { setAuthCookie, clearAuthCookie, readToken } from "../auth.js";

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = ({ id, name, email, role, phone }) => ({ id, name, email, role, phone });
const cleanEmail = (e) => String(e ?? "").trim().toLowerCase();

router.post("/signup", async (req, res) => {
  const { name, email, password, phone, role = "renter" } = req.body ?? {};
  const data = { name: String(name ?? "").trim(), email: cleanEmail(email) };
  if (!data.name || !EMAIL_RE.test(data.email))
    return res.status(400).json({ error: "Enter your name and a valid email" });
  if (typeof password !== "string" || password.length < 8 || password.length > 72)
    return res.status(400).json({ error: "Password must be 8–72 characters" });
  if (!["renter", "owner"].includes(role)) // admin can't self-register
    return res.status(400).json({ error: "Invalid role" });

  try {
    const user = await prisma.user.create({
      data: { ...data, role, phone: String(phone ?? "").trim() || null,
              passwordHash: await bcrypt.hash(password, 12) },
    });
    setAuthCookie(res, user);
    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    if (err.code === "P2002") return res.status(409).json({ error: "Email already registered" });
    throw err;
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  const user = await prisma.user.findUnique({ where: { email: cleanEmail(email) } });
  const ok = user && typeof password === "string" && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ error: "Wrong email or password" });
  setAuthCookie(res, user);
  res.json({ user: publicUser(user) });
});

router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

// Returns { user: null } when logged out, so the client sees no 401 noise.
router.get("/me", async (req, res) => {
  const payload = readToken(req);
  const user = payload && (await prisma.user.findUnique({ where: { id: payload.id } }));
  if (!user) clearAuthCookie(res);
  res.json({ user: user ? publicUser(user) : null });
});

export default router;
