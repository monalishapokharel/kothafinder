// Vercel: the whole Express API as one serverless function. Vercel runs it only when a request comes, so it never
// "sleeps" the way Render's free plan does (a quiet spell costs about a second, not a minute).
// The build bundles src/app.js into _app.js, because Vercel compiles the generated Prisma .ts files to .js and
// their ".ts" imports would break. server/vercel.json sends every path here; locally and on Render, src/index.js starts it as before.
import { app } from "./_app.js";

export default app;
