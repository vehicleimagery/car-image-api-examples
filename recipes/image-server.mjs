// A small server between your website and the API. The key stays here, and the page only needs
//   <img src="/car-image?brand=Volkswagen&model=Golf&year=2024" alt="Volkswagen Golf 2024">
//
// Usage: node recipes/image-server.mjs   (PORT is 3000 unless you set it)

import { createServer } from "node:http";

const BASE_URL = process.env.VI_BASE_URL ?? "https://api.vehicleimagery.com";
const DAY = 24 * 60 * 60 * 1000;

// Image links work for seven days. Renew them a day earlier.
const links = new Map();

async function get(segments, query = "") {
  const path = segments.map((s) => encodeURIComponent(s)).join("/");
  const response = await fetch(`${BASE_URL}/api/${path}${query}`, {
    headers: { "x-api-key": process.env.VI_API_KEY ?? "" },
  });
  if (!response.ok) throw Object.assign(new Error("lookup failed"), { status: response.status });
  const body = await response.json();
  return Array.isArray(body) ? body[0] : body;
}

async function imageLink(brand, model, year) {
  const key = JSON.stringify([brand, model, year]);
  const known = links.get(key);
  if (known && known.until > Date.now()) return known.url;

  const car = await get([brand, model, year]);
  const variant = car.variants[0];
  const { trims } = await get([brand, model, car.year, variant]);
  const image = await get(
    [brand, model, car.year, variant, trims[0], "front_left"],
    "?format=webp&width=1200&shadow=true",
  );
  if (links.size >= 5000) links.delete(links.keys().next().value);
  links.set(key, { url: image.image_url, until: Date.now() + 6 * DAY });
  return image.image_url;
}

const server = createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url, "http://localhost");
  const [brand, model, year] = ["brand", "model", "year"].map((name) => searchParams.get(name));
  if (pathname !== "/car-image" || !brand || !model || !/^\d{4}$/.test(year ?? "")) {
    response.writeHead(400).end("Use /car-image with brand, model and year");
    return;
  }
  try {
    const location = await imageLink(brand, model, year);
    response.writeHead(302, { location, "cache-control": "public, max-age=3600" }).end();
  } catch (error) {
    // 404: this car is not in the catalog, show your placeholder. Anything else: try again later.
    response.writeHead(error.status === 404 ? 404 : 502).end();
  }
});

server.listen(process.env.PORT ?? 3000, () => {
  console.log(`http://localhost:${server.address().port}/car-image?brand=Volkswagen&model=Golf&year=2024`);
});
