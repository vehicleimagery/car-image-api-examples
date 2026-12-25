# Car image API examples

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/vehicleimagery/car-image-api-examples/main/docs/banner-dark.webp">
  <img src="https://raw.githubusercontent.com/vehicleimagery/car-image-api-examples/main/docs/banner-light.webp" alt="A code change that removes &quot;TODO: car image&quot; and adds the image of a Kia EV9" width="1000">
</picture>

[![Tests](https://github.com/vehicleimagery/car-image-api-examples/actions/workflows/test.yml/badge.svg)](https://github.com/vehicleimagery/car-image-api-examples/actions/workflows/test.yml)

Get the image of a specific car from the [Vehicle Imagery](https://vehicleimagery.com) API. The same small program in eight languages, plus two recipes you can copy into a project.

| Language | File | Run it |
| --- | --- | --- |
| curl and jq | [curl/car-image.sh](curl/car-image.sh) | `curl/car-image.sh Volkswagen Golf 2024` |
| JavaScript (Node.js 18+) | [node/car-image.mjs](node/car-image.mjs) | `node node/car-image.mjs Volkswagen Golf 2024` |
| Python 3.9+ | [python/car_image.py](python/car_image.py) | `python3 python/car_image.py Volkswagen Golf 2024` |
| PHP 8.1+ | [php/car-image.php](php/car-image.php) | `php php/car-image.php Volkswagen Golf 2024` |
| Ruby 2.6+ | [ruby/car_image.rb](ruby/car_image.rb) | `ruby ruby/car_image.rb Volkswagen Golf 2024` |
| Go 1.21+ | [go/main.go](go/main.go) | `go run -C go . Volkswagen Golf 2024` |
| C# (.NET 8+) | [csharp/Program.cs](csharp/Program.cs) | `dotnet run --project csharp -- Volkswagen Golf 2024` |
| Java 17+ and Maven | [java/…/CarImage.java](java/src/main/java/CarImage.java) | `mvn -q -f java compile exec:java -Dexec.args="Volkswagen Golf 2024"` |

Only the Java version needs a package, because Java has no JSON parser of its own.

## Before you start

You need an API key. [Tell us what you are building](https://vehicleimagery.com/contact) and we set one up for you. Then put it into the environment:

```bash
export VI_API_KEY=your-key
```

View and color are optional:

```bash
python3 python/car_image.py "Land Rover" "Range Rover Sport" 2023 rear_right "Santorini Black"
```

The link goes to standard output. Which car you got and any notes go to standard error, so you can pipe the link into the next program.

## What the program does

```text
GET /api/Volkswagen/Golf/2024                              → variants  ["Hatchback"]
GET /api/Volkswagen/Golf/2024/Hatchback                    → trims     ["Base", "Life"]
GET /api/Volkswagen/Golf/2024/Hatchback/Base/front_left    → image_url
```

It takes the first variant and the first trim. In a real project, match them to your vehicle data once and store the result.

Four things are easy to miss:

- **Every answer is a list with one entry.** The examples unwrap it.
- **The year in the answer can differ from yours.** A car is listed under the first year of its generation. Continue with the year you got back.
- **A 404 helps you.** `not_found` names the part that does not exist, and `alternatives` lists what does.
- **A wrong color is not an error.** You get the original paint and a code in `errornotes`. The [documentation](https://vehicleimagery.com/documentation) explains the codes.

## Recipes

### Add an image to every row of a vehicle list

[recipes/csv_with_images.py](recipes/csv_with_images.py) reads a CSV with brand, model, year and color, and writes the same list with a link per car. Two identical cars cause one lookup, and a row without a match tells you why.

```bash
python3 recipes/csv_with_images.py recipes/vehicles.csv > vehicles-with-images.csv
```

### Show car images on a website without exposing the key

[recipes/image-server.mjs](recipes/image-server.mjs) is a small server between your page and the API. It remembers each link for six days, one day less than the link is valid.

```html
<img src="/car-image?brand=Volkswagen&model=Golf&year=2024" alt="Volkswagen Golf 2024">
```

If the server is open to the internet, only answer for cars you have in stock. Otherwise strangers can use up your quota.

## Rules for the images

- Links work for seven days. Request a new one instead of storing it for good.
- You may cache an image for up to seven days. The [image license](https://vehicleimagery.com/license) has the full terms.
- Keep the key on the server, never in a browser or an app.

## Tests

The tests run every example against a small [mock server](test/mock-server.mjs), so they need no key:

```bash
node test/run.mjs python
node test/recipes.mjs
```

## More ways to connect

Client libraries: [TypeScript](https://github.com/vehicleimagery/vehicleimagery-sdk) · [Python](https://github.com/vehicleimagery/vehicleimagery-python) · [PHP](https://github.com/vehicleimagery/vehicleimagery-php) · [Go](https://github.com/vehicleimagery/vehicleimagery-go)

Tools: [MCP server](https://github.com/vehicleimagery/vehicleimagery-mcp) · [n8n](https://github.com/vehicleimagery/n8n-nodes-vehicleimagery) · [Node-RED](https://github.com/vehicleimagery/node-red-vehicleimagery) · [Strapi](https://github.com/vehicleimagery/strapi-plugin-vehicleimagery) · [Dify](https://marketplace.dify.ai/plugins/vehicleimagery/vehicleimagery) · [Postman](https://www.postman.com/vehicleimagery) · [OpenAPI](https://api.vehicleimagery.com/api/openapi.json)

Missing your language? [Open an issue](https://github.com/vehicleimagery/car-image-api-examples/issues).

## License

The code is under the [MIT license](LICENSE). The images are not part of it.
