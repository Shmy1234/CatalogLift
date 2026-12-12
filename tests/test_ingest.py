import json

import pytest

from cataloglift.domain import IngestError
from cataloglift.ingest import parse_catalog

HEADER = "id,title,description,price,stock,category\n"


def test_parses_valid_rows() -> None:
    result = parse_catalog(HEADER + "a1,Red Mug,Ceramic mug,9.5,3,kitchen\n")
    assert [item.id for item in result.items] == ["a1"]
    assert result.items[0].price == 9.5
    assert result.items[0].stock == 3
    assert result.rejections == ()


def test_rejects_bad_rows_with_line_numbers() -> None:
    text = HEADER + ",No Id,d,1,1,c\nb2,,d,1,1,c\nc3,Ok,d,abc,1,c\nd4,Fine,d,2,1,c\n"
    result = parse_catalog(text)
    assert [item.id for item in result.items] == ["d4"]
    assert [rejection.line for rejection in result.rejections] == [2, 3, 4]


def test_rejects_duplicate_ids() -> None:
    result = parse_catalog(HEADER + "a1,One,d,1,1,c\na1,Two,d,1,1,c\n")
    assert len(result.items) == 1
    assert result.rejections[0].line == 3


def test_column_mapping_and_optional_columns() -> None:
    text = "sku,name,cost\nx,Lamp,12\n"
    result = parse_catalog(text, {"id": "sku", "title": "name", "price": "cost"})
    assert result.items[0].title == "Lamp"
    assert result.items[0].stock == 1
    assert result.items[0].description == ""


def test_missing_required_column_raises() -> None:
    with pytest.raises(IngestError):
        parse_catalog("id,title\na,b\n")


def test_empty_input_raises() -> None:
    with pytest.raises(IngestError):
        parse_catalog("")


@pytest.mark.parametrize("price", ["nan", "NaN", "inf", "-inf", "Infinity", "-Infinity"])
def test_rejects_nonfinite_prices(price: str) -> None:
    result = parse_catalog(HEADER + f"a1,Mug,d,{price},1,c\nb2,Cup,d,2,1,c\n")
    assert [item.id for item in result.items] == ["b2"]
    assert [r.reason for r in result.rejections] == ["non-finite price"]
    json.dumps([item.price for item in result.items], allow_nan=False)
