// Prints the link to an image of one car. Needs Node.js 18 or newer, no packages.
// Usage: node car-image.mjs Volkswagen Golf 2024 [view] [color]

const BASE_URL = process.env.VI_BASE_URL ?? "https://api.vehicleimagery.com";

async function get(segments, query = {}) {
  const path = segments.map((s) => encodeURIComponent(s)).join("/");
  const search = new URLSearchParams(query).toString();
  const response = await fetch(`${BASE_URL}/api/${path}${search && `?${search}`}`, {
    headers: { "x-api-key": process.env.VI_API_KEY ?? "" },
  });
  const body = await response.json();
  if (!response.ok) {
    // A 404 names the part that does not exist and what you can use instead.
    const options = Object.values(body.alternatives ?? {}).flat().slice(0, 10);
    throw new Error(`${body.error} ${options.join(", ")}`);
  }
  return Array.isArray(body) ? body[0] : body;
}

async function carImage({ brand, model, year, view = "front_left", color }) {
  // 1. The body variants of this year, for example "Hatchback".
  //    The answer can carry another year: cars are listed under the first year of a generation.
  const car = await get([brand, model, year]);
  const variant = car.variants[0];

  // 2. The trims of that variant, for example "Life"
  const { trims } = await get([brand, model, car.year, variant]);

  // 3. The image
  return get([brand, model, car.year, variant, trims[0], view], {
    format: "webp",
    width: 1200,
    shadow: true,
    ...(color && { color }),
  });
}

const [brand, model, year, view, color] = process.argv.slice(2);
try {
  const image = await carImage({ brand, model, year, view, color });
  const { variant, trim, settings, errornotes = [] } = image;
  console.error(`${image.brand} ${image.model} ${image.year} ${variant} ${trim}, ${image.view}, ${settings.color}`);
  for (const note of errornotes) console.error(`note: ${note}`);
  console.log(image.image_url);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
