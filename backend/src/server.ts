import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { ensureSeedData } from "./utils/seed.js";

async function startServer() {
  await connectDatabase();
  await ensureSeedData();

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[Server] CampusCraft API listening on http://localhost:${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error("[Server] Failed to start:", err);
  process.exit(1);
});
