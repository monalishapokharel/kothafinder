import { Router } from "express";
import crypto from "node:crypto";
import { requireRole } from "../auth.js";

const router = Router();
const FOLDER = "kothafinder";
const FORMATS = "jpg,jpeg,png,webp";

// Signs a direct browser upload to Cloudinary, so the file never passes
// through our server and the API secret never reaches the browser.
router.post("/sign", requireRole("owner", "admin"), (req, res) => {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } =
    process.env;
  if (!cloudName || !apiKey || !secret) {
    return res.status(503).json({ error: "Photo uploads are not set up yet" });
  }
  const timestamp = Math.round(Date.now() / 1000);
  // Cloudinary signs the sorted params joined with &, followed by the secret.
  const toSign = `allowed_formats=${FORMATS}&folder=${FOLDER}&timestamp=${timestamp}`;
  const signature = crypto.createHash("sha1").update(toSign + secret).digest("hex");
  res.json({ cloudName, apiKey, timestamp, signature, folder: FOLDER, allowedFormats: FORMATS });
});

export default router;
