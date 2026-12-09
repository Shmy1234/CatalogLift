from cataloglift.domain import Item


def make_item(
    item_id: str,
    title: str,
    description: str = "",
    price: float = 10.0,
    stock: int = 5,
) -> Item:
    return Item(item_id, title, description, price, stock, "general")


def sample_items() -> list[Item]:
    return [
        make_item("1", "Ceramic coffee mug", "Large ceramic mug for hot coffee and tea", 8.0),
        make_item("2", "Steel water bottle", "Insulated bottle keeps drinks cold", 25.0),
        make_item("3", "Wool hiking socks", "Warm merino socks for long hikes", 14.0, 0),
        make_item("4", "Leather notebook", "Hand stitched notebook with lined pages", 18.0),
        make_item("5", "Espresso cup set", "Four small porcelain cups for espresso", 30.0),
    ]
