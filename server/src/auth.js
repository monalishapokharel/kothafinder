import jwt from "jsonwebtoken";

const COOKIE = "token";
const opts = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
});

export function setAuthCookie(res, user) {
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie(COOKIE, token, { ...opts(), maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE, opts());

export function readToken(req) {
  try {
    return jwt.verify(req.cookies?.[COOKIE], process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  req.user = readToken(req);
  if (!req.user) return res.status(401).json({ error: "Please log in" });
  next();
}

// usage: router.post("/", requireRole("owner", "admin"), handler)
export const requireRole = (...roles) => [
  requireAuth,
  (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Not allowed" }),
];
