// Runs one example against the mock server: node test/run.mjs python
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { requests, start } from "./mock-server.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

// Every example takes the same arguments and prints the same result.
const COMMANDS = {
  curl: (args) => ["bash", ["curl/car-image.sh", ...args]],
  node: (args) => ["node", ["node/car-image.mjs", ...args]],
  python: (args) => ["python3", ["python/car_image.py", ...args]],
  ruby: (args) => ["ruby", ["ruby/car_image.rb", ...args]],
  php: (args) => ["php", ["php/car-image.php", ...args]],
  go: (args) => ["go", ["run", "-C", "go", ".", ...args]],
  csharp: (args) => ["dotnet", ["run", "--project", "csharp", "--", ...args]],
  java: (args) => [
    "mvn",
    ["-q", "-f", "java", "compile", "exec:java", `-Dexec.args=${args.map((a) => `'${a}'`).join(" ")}`],
  ],
};

const language = process.argv[2];
if (!COMMANDS[language]) throw new Error(`Choose one of: ${Object.keys(COMMANDS).join(", ")}`);
const { server, url } = await start();

function run([command, args], key = "test-key") {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, VI_BASE_URL: url, VI_API_KEY: key };
    const child = spawn(command, args, { cwd: root, env });
    let out = "";
    let err = "";
    child.stdout.on("data", (data) => (out += data));
    child.stderr.on("data", (data) => (err += data));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, out, err }));
  });
}

async function check(name, args, expect, key) {
  requests.length = 0;
  const result = await run(COMMANDS[language](args), key);
  try {
    expect(result);
    console.log(`ok    ${language}: ${name}`);
  } catch (error) {
    console.log(`FAIL  ${language}: ${name}\n${error.message}\n${JSON.stringify(result, null, 2)}\n${requests.join("\n")}`);
    process.exitCode = 1;
  }
}

const link = (slug) => `https://cdn.example/${slug}.webp?w=1200&verify=abc%3D&expire=1\n`;

await check("finds an image in three requests", ["Volkswagen", "Golf", "2024"], ({ code, out, err }) => {
  assert.equal(code, 0);
  assert.equal(out, link("volkswagen-golf-2024-front_left-default"));
  assert.match(err, /Volkswagen Golf 2024 Hatchback Life, front_left, default/);
  assert.equal(requests.length, 3);
});

await check(
  "handles spaces, special characters, another year, view and color",
  ["Land Rover", "Range Rover Sport", "2023", "rear_right", "Santorini Black"],
  ({ code, out, err }) => {
    assert.equal(code, 0);
    assert.equal(out, link("land-rover-range-rover-sport-2022-rear_right-santorini-black"));
    assert.match(err, /Land Rover Range Rover Sport 2022 SUV SE & Dynamic, rear_right, Santorini Black/);
  },
);

await check(
  "shows the note when a color is not available",
  ["Volkswagen", "Golf", "2024", "left", "No Such Color"],
  ({ code, out, err }) => {
    assert.equal(code, 0);
    assert.equal(out, link("volkswagen-golf-2024-left-default"));
    assert.match(err, /note: F04/);
  },
);

await check("suggests alternatives for a wrong model", ["Volkswagen", "Gulf", "2024"], ({ code, out, err }) => {
  assert.notEqual(code, 0);
  assert.equal(out, "");
  assert.match(err, /No data found\. Golf/);
});

await check(
  "reports a wrong key",
  ["Volkswagen", "Golf", "2024"],
  ({ code, out, err }) => {
    assert.notEqual(code, 0);
    assert.equal(out, "");
    assert.match(err, /Invalid API Key/);
  },
  "wrong-key",
);

server.close();
