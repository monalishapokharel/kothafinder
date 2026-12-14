import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import healthRouter from "./routes/health.js";
import authRouter from "./routes/auth.js";
import listingsRouter, { listFacilities } from "./routes/listings.js";
import uploadsRouter from "./routes/uploads.js";
import favouritesRouter from "./routes/favourites.js";
import messagesRouter from "./routes/messages.js";
import adminRouter from "./routes/admin.js";

export const app = express();

app.set("trust proxy", 1); // behind Render's proxy
app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// All routes live under /api. The client reaches them through a same-origin
// proxy (Vite in dev, a Vercel rewrite in production), so no CORS is needed
// and auth cookies stay first-party.
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.get("/api/facilities", listFacilities);
app.use("/api/listings", listingsRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/favourites", favouritesRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/admin", adminRouter);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: "Something went wrong" });
});
