import json
import random
import threading
from collections.abc import Iterator
from http.client import HTTPConnection
from pathlib import Path

import pytest

from cataloglift.api import Api
from cataloglift.assistant import ExtractiveModel
from cataloglift.generate import generate_catalog, to_csv
from cataloglift.server import build_server


@pytest.fixture
def connection(tmp_path: Path) -> Iterator[HTTPConnection]:
    (tmp_path / "index.html").write_text("<p>app</p>", encoding="utf-8")
    api = Api(to_csv(generate_catalog(40, random.Random(2))), ExtractiveModel(), 1)
    server = build_server(api, "127.0.0.1", 0, tmp_path)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield HTTPConnection("127.0.0.1", server.server_address[1], timeout=10)
    server.shutdown()
    server.server_close()


def test_serves_api_json(connection: HTTPConnection) -> None:
    connection.request("GET", "/api/search?q=mug&limit=3")
    response = connection.getresponse()
    assert response.status == 200
    assert len(json.loads(response.read())["hits"]) <= 3


def test_posts_json_body(connection: HTTPConnection) -> None:
    body = json.dumps({"question": "steel kettle"})
    connection.request("POST", "/api/ask", body, {"Content-Type": "application/json"})
    assert "answer" in json.loads(connection.getresponse().read())


def test_unknown_paths_fall_back_to_app_shell(connection: HTTPConnection) -> None:
    connection.request("GET", "/search/deep/link")
    assert connection.getresponse().read() == b"<p>app</p>"


def test_traversal_does_not_escape_web_root(connection: HTTPConnection) -> None:
    connection.request("GET", "/../../pyproject.toml")
    assert connection.getresponse().read() == b"<p>app</p>"
