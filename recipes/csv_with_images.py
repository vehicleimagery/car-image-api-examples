"""Adds an image link to every row of a vehicle list.

Usage: python recipes/csv_with_images.py vehicles.csv > vehicles-with-images.csv

The CSV needs the columns brand, model and year. The column color is optional.
Two rows with the same car cause only one lookup. A row without a match keeps an
empty image_url and gets the reason in the column image_note.
"""

import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "python"))
from car_image import CarImageError, car_image  # noqa: E402


def add_images(rows, lookup=car_image):
    known = {}
    for row in rows:
        key = (row["brand"], row["model"], row["year"], row.get("color") or None)
        if key not in known:
            brand, model, year, color = key
            try:
                image = lookup(brand, model, year, color=color)
                known[key] = (image["image_url"], "; ".join(image.get("errornotes", [])))
            except CarImageError as error:
                known[key] = ("", str(error))
        yield {**row, "image_url": known[key][0], "image_note": known[key][1]}


if __name__ == "__main__":
    with open(sys.argv[1], newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        writer = csv.DictWriter(sys.stdout, [*reader.fieldnames, "image_url", "image_note"], lineterminator="\n")
        writer.writeheader()
        writer.writerows(add_images(reader))
