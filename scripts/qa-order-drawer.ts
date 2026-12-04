import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { configureOrdersTransitionEnvironment, ordersTransitionTarget } from "./orders-transition-environment";

// Reuse the identified synthetic detail fixture; never migrate the source database.
const source = ordersTransitionTarget("file:./data/orders-transition-freeze-phase3-20261029.sqlite");
const target = ordersTransitionTarget(`file:./data/orders-transition-drawer-qa-${crypto.randomUUID()}.sqlite`);
const marker = JSON.parse(readFileSync(`${source.path}.scenario.json`, "utf8"));
if (!marker.phase3DetailReady || marker.databasePath !== source.path) throw new Error("Identified synthetic detail fixture required; prepare scripts/qa-orders-detail.ts first.");
configureOrdersTransitionEnvironment(target.url);
process.env.BETTER_AUTH_URL = "http://127.0.0.1:3162";
const compiled = process.env.LOTI_QA_USE_BUILD === "1";
process.env.LOTI_NEXT_DIR = compiled ? ".next-orders-transition-drawer-build" : ".next-orders-transition-drawer-qa";
process.env.LOTI_ORDERS_TRANSITION_QA = "1";
process.env.LOTI_QC_MANAGER_USER_ID = marker.people[0];
const { openDatabase } = await import("../src/lib/db/connection");
if (!existsSync(target.path)) {
  const original = openDatabase(source.url);
  try { await original.client.execute({ sql: "VACUUM INTO ?", args: [target.path] }); }
  finally { original.client.close(); }
}
const { migrateDatabase } = await import("./migrate");
await migrateDatabase(target.url);
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", ...(compiled ? ["start"] : ["dev", "--webpack"]), "-H", "127.0.0.1", "-p", "3162"], { stdio: "inherit", env: process.env, windowsHide: true });
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => child.kill(signal));
child.on("exit", code => { process.exitCode = code ?? 1; });
