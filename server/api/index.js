// Vercel: the whole Express API as one serverless function. Vercel runs it only when a request comes, so it never
// "sleeps" the way Render's free plan does (a quiet spell costs about a second, not a minute).
// server/vercel.json sends every path here; locally and on Render, src/index.js starts it as before.
import { app } from "../src/app.js";

export default app;
