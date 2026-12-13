/**
 * One-off: moves leads from the previous status names to the current ones. Safe to run again.
 *   npm run migrate:lead-status            (dry run: shows the counts)
 *   npm run migrate:lead-status -- --apply
 */
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { Inquiry } from "../src/modules/inquiries/inquiries.model.js";

const MAP = { reviewing: "new", qualified: "in_discussion", closed: "rejected" } as const;

async function main() {
  await connectDatabase();
  const apply = process.argv.includes("--apply");
  for (const [from, to] of Object.entries(MAP)) {
    // The raw collection, because the old values are no longer allowed by the schema.
    const count = await Inquiry.collection.countDocuments({ status: from });
    if (apply && count) await Inquiry.collection.updateMany({ status: from }, { $set: { status: to } });
    console.log(`${from} -> ${to}: ${count}${apply ? " updated" : " to update"}`);
  }
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
