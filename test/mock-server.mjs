// Answers like the real API for a handful of cars, so the examples can be tested without a key.
import { createServer } from "node:http";

const CATALOG = {
  Volkswagen: { Golf: { 2024: { Hatchback: ["Life", "Base"] } } },
  "Land Rover": { "Range Rover Sport": { 2022: { SUV: ["SE & Dynamic", "Autobiography"] } } },
};
const VIEWS = ["front_left", "left", "rear_left", "rear", "rear_right", "right", "front_right", "front"];
const COLORS = ["Santorini Black", "Deep Black Pearl"];

function answer(url) {
  const [api, ...segments] = url.pathname.slice(1).split("/").map(decodeURIComponent);
  const [brand, model, year, variant, trim, view] = segments;
  const missing = (level, options) => [
    404,
    { error: "No data found.", not_found: level, alternatives: { [`${level}s`]: options } },
  ];
  if (api !== "api" || segments.length < 3) return [404, { error: "Unknown path" }];
  if (!CATALOG[brand]) return missing("brand", Object.keys(CATALOG));
  if (!CATALOG[brand][model]) return missing("model", Object.keys(CATALOG[brand]));
  // Like the real API: another year of the same generation leads to the first one.
  const found = Object.keys(CATALOG[brand][model])[0];
  const variants = CATALOG[brand][model][found];
  const car = { brand, model, year: Number(found) };
  if (!variant) return [200, [{ ...car, variants: Object.keys(variants) }]];
  if (year !== found) return [400, { error: `Continue with the year ${found} from the first answer` }];
  if (!variants[variant]) return missing("variant", Object.keys(variants));
  if (!trim) return [200, [{ ...car, variant, trims: variants[variant] }]];
  if (!variants[variant].includes(trim)) return missing("trim", variants[variant]);
  if (!VIEWS.includes(view)) return missing("view", VIEWS);

  const q = Object.fromEntries(url.searchParams);
  if (q.format !== "webp" || q.width !== "1200" || q.shadow !== "true") {
    return [400, { error: `Unexpected options ${url.search}` }];
  }
  const known = !q.color || COLORS.includes(q.color);
  const color = q.color && known ? q.color : "default";
  const slug = [brand, model, found, view, color].join("-").toLowerCase().replaceAll(" ", "-");
  return [
    200,
    [
      {
        id: 1, ...car, variant, trim, version: "v1", view, format: "webp",
        settings: { color, shadow: true, width: 1200 },
        image_url: `https://cdn.example/${slug}.webp?w=1200&verify=abc%3D&expire=1`,
        ...(known ? {} : { errornotes: ["F04"] }),
      },
    ],
  ];
}

export const requests = [];

export function start() {
  return new Promise((resolve) => {
    const server = createServer((request, response) => {
      requests.push(request.url);
      const [status, body] =
        request.headers["x-api-key"] === "test-key"
          ? answer(new URL(request.url, "http://localhost"))
          : [401, { error: request.headers["x-api-key"] ? "Invalid API Key" : "Missing x-api-key header" }];
      response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}
