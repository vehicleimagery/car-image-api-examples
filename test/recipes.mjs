// Runs the recipes against the mock server: node test/recipes.mjs
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { requests, start } from "./mock-server.mjs";

const cwd = fileURLToPath(new URL("..", import.meta.url));
const { server, url } = await start();
const env = { ...process.env, VI_BASE_URL: url, VI_API_KEY: "test-key", PORT: "0" };

// The vehicle list
const { stdout } = await promisify(execFile)("python3", ["recipes/csv_with_images.py", "recipes/vehicles.csv"], { cwd, env });
const rows = stdout.trim().split("\n");
assert.equal(rows[0], "stock_number,brand,model,year,color,image_url,image_note");
assert.match(rows[1], /^N-1042,.*volkswagen-golf-2024-front_left-default\.webp/);
assert.equal(rows[2].replace("N-1043", "N-1042"), rows[1]);
assert.match(rows[3], /range-rover-sport-2022-front_left-santorini-black\.webp/);
assert.match(rows[4], /^N-1061,Volkswagen,Gulf,2024,,,No data found\. Golf$/);
assert.equal(requests.length, 7, "the second Golf must not cause new requests");
console.log("ok    recipe: vehicle list with image links");

// The image server
requests.length = 0;
const child = spawn("node", ["recipes/image-server.mjs"], { cwd, env, stdio: ["ignore", "pipe", "inherit"] });
try {
  const [line] = await once(child.stdout, "data");
  const { origin } = new URL(String(line).trim());
  const ask = (query) => fetch(`${origin}/car-image${query}`, { redirect: "manual" });

  const first = await ask("?brand=Volkswagen&model=Golf&year=2024");
  assert.equal(first.status, 302);
  assert.match(first.headers.get("location"), /volkswagen-golf-2024-front_left-default\.webp/);
  assert.equal((await ask("?brand=Volkswagen&model=Golf&year=2024")).status, 302);
  assert.equal(requests.length, 3, "the second request must come from memory");
  assert.equal((await ask("?brand=Volkswagen&model=Gulf&year=2024")).status, 404);
  assert.equal((await ask("?brand=Volkswagen")).status, 400);
  console.log("ok    recipe: image server");
} finally {
  child.kill();
  server.close();
}
