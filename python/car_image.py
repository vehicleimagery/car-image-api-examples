"""Prints the link to an image of one car. Needs Python 3.9 or newer, no packages.

Usage: python car_image.py Volkswagen Golf 2024 [view] [color]
"""

import json
import os
import sys
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

BASE_URL = os.environ.get("VI_BASE_URL", "https://api.vehicleimagery.com")


class CarImageError(Exception):
    pass


def get(*segments, **query):
    path = "/".join(quote(str(segment), safe="") for segment in segments)
    url = f"{BASE_URL}/api/{path}" + (f"?{urlencode(query)}" if query else "")
    headers = {"x-api-key": os.environ.get("VI_API_KEY", ""), "user-agent": "car-image-api-examples"}
    try:
        with urlopen(Request(url, headers=headers), timeout=30) as response:
            body = json.load(response)
    except HTTPError as error:
        body = json.load(error)
        # A 404 names the part that does not exist and what you can use instead.
        options = [name for names in body.get("alternatives", {}).values() for name in names]
        raise CarImageError(f"{body['error']} {', '.join(map(str, options[:10]))}") from None
    return body[0] if isinstance(body, list) else body


def car_image(brand, model, year, view="front_left", color=None):
    # 1. The body variants of this year, for example "Hatchback".
    #    The answer can carry another year: cars are listed under the first year of a generation.
    car = get(brand, model, year)
    year, variant = car["year"], car["variants"][0]

    # 2. The trims of that variant, for example "Life"
    trim = get(brand, model, year, variant)["trims"][0]

    # 3. The image
    options = {"format": "webp", "width": 1200, "shadow": "true"}
    if color:
        options["color"] = color
    return get(brand, model, year, variant, trim, view, **options)


if __name__ == "__main__":
    try:
        image = car_image(*sys.argv[1:])
    except CarImageError as error:
        sys.exit(str(error))
    print(
        "{brand} {model} {year} {variant} {trim}, {view}, ".format(**image) + image["settings"]["color"],
        file=sys.stderr,
    )
    for note in image.get("errornotes", []):
        print(f"note: {note}", file=sys.stderr)
    print(image["image_url"])
