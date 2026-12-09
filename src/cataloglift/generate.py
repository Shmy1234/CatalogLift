import csv
import io
import random

from cataloglift.domain import Item

CATALOG_THEMES: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "kitchen": (("ceramic", "steel", "glass", "bamboo"), ("mug", "kettle", "bowl", "whisk")),
    "outdoor": (("waterproof", "foldable", "wool", "padded"), ("jacket", "tent", "socks", "pack")),
    "office": (
        ("leather", "wooden", "compact", "ergonomic"),
        ("notebook", "desk", "lamp", "chair"),
    ),
    "garden": (("copper", "cedar", "ceramic", "folding"), ("planter", "trowel", "bench", "hose")),
}
USES = ("daily use", "gifts", "small spaces", "travel", "long days", "family meals")
SHORT_EVERY = 11
DUPLICATE_EVERY = 17
MAX_PRICE = 120
HEADER = ("id", "title", "description", "price", "stock", "category")


def generate_catalog(count: int, rng: random.Random) -> list[Item]:
    themes = sorted(CATALOG_THEMES)
    items: list[Item] = []
    for number in range(count):
        category = themes[number % len(themes)]
        adjectives, nouns = CATALOG_THEMES[category]
        adjective = rng.choice(adjectives)
        noun = rng.choice(nouns)
        title = f"{adjective.capitalize()} {noun}"
        if number % DUPLICATE_EVERY == DUPLICATE_EVERY - 1 and items:
            title = items[-1].title
        description = (
            "n/a"
            if number % SHORT_EVERY == SHORT_EVERY - 1
            else f"A {adjective} {noun} made for {rng.choice(USES)} and {rng.choice(USES)}"
        )
        price = round(rng.uniform(4, MAX_PRICE), 2)
        stock = rng.choice((0, 3, 8, 20))
        items.append(Item(f"sku-{number:04d}", title, description, price, stock, category))
    return items


def to_csv(items: list[Item]) -> str:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(HEADER)
    for item in items:
        writer.writerow(
            [item.id, item.title, item.description, item.price, item.stock, item.category]
        )
    return buffer.getvalue()
