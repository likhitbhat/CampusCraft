import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { ensureSeedData } from "./seed.js";

async function run() {
  const syncServices = process.argv.includes("--sync");
  await connectDatabase();
  await ensureSeedData({ syncServices });
  console.log(
    `[Seed] Services and admin bootstrap complete${syncServices ? " (synced default service prices)" : ""}.`
  );
  await disconnectDatabase();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
