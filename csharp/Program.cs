// Prints the link to an image of one car. Needs .NET 8 or newer, no packages.
// Usage: dotnet run -- Volkswagen Golf 2024 [view] [color]

using System.Text.Json;
using System.Text.Json.Nodes;

if (args.Length < 3)
{
    Console.Error.WriteLine("usage: dotnet run -- BRAND MODEL YEAR [VIEW] [COLOR]");
    return 2;
}

using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
http.DefaultRequestHeaders.Add("x-api-key", Environment.GetEnvironmentVariable("VI_API_KEY") ?? "");
var baseUrl = Environment.GetEnvironmentVariable("VI_BASE_URL") ?? "https://api.vehicleimagery.com";

try
{
    var image = await CarImage(args[0], args[1], args[2], args.ElementAtOrDefault(3), args.ElementAtOrDefault(4));
    Console.Error.WriteLine(
        $"{image["brand"]} {image["model"]} {image["year"]} {image["variant"]} {image["trim"]}, {image["view"]}, {image["settings"]!["color"]}");
    foreach (var note in image["errornotes"]?.AsArray() ?? [])
    {
        Console.Error.WriteLine($"note: {note}");
    }
    Console.WriteLine(image["image_url"]);
    return 0;
}
catch (Exception error) when (error is InvalidOperationException or HttpRequestException or JsonException)
{
    Console.Error.WriteLine(error.Message);
    return 1;
}

async Task<JsonNode> CarImage(string brand, string model, string year, string? view, string? color)
{
    // 1. The body variants of this year, for example "Hatchback".
    //    The answer can carry another year: cars are listed under the first year of a generation.
    var car = await Get([brand, model, year]);
    var foundYear = car["year"]!.ToString();
    var variant = car["variants"]![0]!.ToString();

    // 2. The trims of that variant, for example "Life"
    var trims = await Get([brand, model, foundYear, variant]);
    var trim = trims["trims"]![0]!.ToString();

    // 3. The image
    var query = "?format=webp&width=1200&shadow=true";
    if (!string.IsNullOrEmpty(color))
    {
        query += $"&color={Uri.EscapeDataString(color)}";
    }
    return await Get([brand, model, foundYear, variant, trim, string.IsNullOrEmpty(view) ? "front_left" : view], query);
}

async Task<JsonNode> Get(string[] segments, string query = "")
{
    var path = string.Join('/', segments.Select(Uri.EscapeDataString));
    using var response = await http.GetAsync($"{baseUrl}/api/{path}{query}");
    var body = JsonNode.Parse(await response.Content.ReadAsStringAsync())!;
    if (!response.IsSuccessStatusCode)
    {
        // A 404 names the part that does not exist and what you can use instead.
        var options = body["alternatives"]?.AsObject().SelectMany(level => level.Value!.AsArray()).Take(10) ?? [];
        throw new InvalidOperationException($"{body["error"]} {string.Join(", ", options)}");
    }
    return body is JsonArray list ? list[0]! : body;
}
