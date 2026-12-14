import express from "express";
import helmet from "helmet";
import healthRouter from "./routes/health.js";

export const app = express();

app.set("trust proxy", 1); // behind Render's proxy
app.use(helmet());
app.use(express.json({ limit: "100kb" }));

// All routes live under /api. The client reaches them through a same-origin
// proxy (Vite in dev, a Vercel rewrite in production), so no CORS is needed
// and auth cookies stay first-party.
app.use("/api/health", healthRouter);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: "Something went wrong" });
});
