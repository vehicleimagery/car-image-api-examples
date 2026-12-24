// Prints the link to an image of one car. Needs Java 17 or newer and Maven.
// Usage: mvn -q compile exec:java -Dexec.args="Volkswagen Golf 2024 [view] [color]"

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

public class CarImage {
    private static final String BASE_URL =
            System.getenv().getOrDefault("VI_BASE_URL", "https://api.vehicleimagery.com");
    private static final String API_KEY = System.getenv().getOrDefault("VI_API_KEY", "");
    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static final ObjectMapper JSON = new ObjectMapper();

    public static void main(String[] args) throws InterruptedException {
        if (args.length < 3) {
            System.err.println("usage: BRAND MODEL YEAR [VIEW] [COLOR]");
            System.exit(2);
        }
        String view = args.length > 3 ? args[3] : "front_left";
        String color = args.length > 4 ? args[4] : null;
        try {
            JsonNode image = carImage(args[0], args[1], args[2], view, color);
            System.err.printf("%s %s %s %s %s, %s, %s%n",
                    text(image, "brand"), text(image, "model"), text(image, "year"), text(image, "variant"),
                    text(image, "trim"), text(image, "view"), text(image.path("settings"), "color"));
            image.path("errornotes").forEach(note -> System.err.println("note: " + note.asText()));
            System.out.println(text(image, "image_url"));
        } catch (IOException error) {
            System.err.println(error.getMessage());
            System.exit(1);
        }
    }

    static JsonNode carImage(String brand, String model, String year, String view, String color)
            throws IOException, InterruptedException {
        // 1. The body variants of this year, for example "Hatchback".
        //    The answer can carry another year: cars are listed under the first year of a generation.
        JsonNode car = get("", brand, model, year);
        String foundYear = text(car, "year");
        String variant = car.path("variants").path(0).asText();

        // 2. The trims of that variant, for example "Life"
        String trim = get("", brand, model, foundYear, variant).path("trims").path(0).asText();

        // 3. The image
        String query = "?format=webp&width=1200&shadow=true" + (color == null ? "" : "&color=" + encode(color));
        return get(query, brand, model, foundYear, variant, trim, view);
    }

    private static JsonNode get(String query, String... segments) throws IOException, InterruptedException {
        String path = Arrays.stream(segments).map(CarImage::encode).collect(Collectors.joining("/"));
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE_URL + "/api/" + path + query))
                .header("x-api-key", API_KEY)
                .timeout(Duration.ofSeconds(30))
                .build();
        HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        JsonNode body = JSON.readTree(response.body());
        if (response.statusCode() != 200) {
            // A 404 names the part that does not exist and what you can use instead.
            List<String> options = new ArrayList<>();
            body.path("alternatives").forEach(level -> level.forEach(name -> options.add(name.asText())));
            throw new IOException(text(body, "error") + " "
                    + options.stream().limit(10).collect(Collectors.joining(", ")));
        }
        return body.isArray() ? body.get(0) : body;
    }

    /** URLEncoder writes a space as "+", which a path does not understand. */
    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String text(JsonNode node, String field) {
        return node.path(field).asText();
    }
}
