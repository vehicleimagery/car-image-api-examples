<?php

// Prints the link to an image of one car. Needs PHP 8.1 or newer with the curl extension.
// Usage: php car-image.php Volkswagen Golf 2024 [view] [color]

declare(strict_types=1);

function get(array $segments, array $query = []): array
{
    $base = getenv('VI_BASE_URL') ?: 'https://api.vehicleimagery.com';
    $url = $base . '/api/' . implode('/', array_map(fn ($s) => rawurlencode((string) $s), $segments));
    if ($query) {
        $url .= '?' . http_build_query($query, '', '&', PHP_QUERY_RFC3986);
    }

    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_HTTPHEADER => ['x-api-key: ' . getenv('VI_API_KEY')],
    ]);
    $answer = curl_exec($curl);
    if ($answer === false) {
        throw new RuntimeException(curl_error($curl));
    }
    $body = json_decode($answer, true, flags: JSON_THROW_ON_ERROR);

    if (curl_getinfo($curl, CURLINFO_RESPONSE_CODE) !== 200) {
        // A 404 names the part that does not exist and what you can use instead.
        $options = array_merge(...array_values($body['alternatives'] ?? []));
        throw new RuntimeException($body['error'] . ' ' . implode(', ', array_slice($options, 0, 10)));
    }

    return array_is_list($body) ? $body[0] : $body;
}

function carImage(string $brand, string $model, string $year, string $view = 'front_left', ?string $color = null): array
{
    // 1. The body variants of this year, for example "Hatchback".
    //    The answer can carry another year: cars are listed under the first year of a generation.
    $car = get([$brand, $model, $year]);
    $variant = $car['variants'][0];

    // 2. The trims of that variant, for example "Life"
    $trim = get([$brand, $model, $car['year'], $variant])['trims'][0];

    // 3. The image
    $options = ['format' => 'webp', 'width' => 1200, 'shadow' => 'true'];
    if ($color !== null) {
        $options['color'] = $color;
    }

    return get([$brand, $model, $car['year'], $variant, $trim, $view], $options);
}

try {
    $image = carImage(...array_slice($argv, 1));
} catch (RuntimeException $error) {
    fwrite(STDERR, $error->getMessage() . PHP_EOL);
    exit(1);
}

$car = implode(' ', [$image['brand'], $image['model'], $image['year'], $image['variant'], $image['trim']]);
fwrite(STDERR, "$car, {$image['view']}, {$image['settings']['color']}" . PHP_EOL);
foreach ($image['errornotes'] ?? [] as $note) {
    fwrite(STDERR, "note: $note" . PHP_EOL);
}
echo $image['image_url'], PHP_EOL;
