import json
import random
import threading
from collections.abc import Iterator
from http.client import HTTPConnection
from io import BytesIO
from pathlib import Path
from socket import socket
from unittest.mock import MagicMock

import pytest

from cataloglift.api import Api
from cataloglift.assistant import ExtractiveModel
from cataloglift.generate import generate_catalog, to_csv
from cataloglift.server import build_server, make_handler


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


@pytest.mark.parametrize("length", ["invalid", "-1"])
def test_rejects_invalid_content_length(connection: HTTPConnection, length: str) -> None:
    connection.request("POST", "/api/ask", b"", {"Content-Length": length})
    response = connection.getresponse()
    assert response.status == 400
    assert json.loads(response.read()) == {"error": "invalid Content-Length"}


def test_rejects_oversized_body_without_reading_it(connection: HTTPConnection) -> None:
    connection.request("POST", "/api/ask", b"", {"Content-Length": str(5 * 1024 * 1024 + 1)})
    response = connection.getresponse()
    assert response.status == 413
    assert "body larger" in json.loads(response.read())["error"]


@pytest.mark.parametrize("body", [b"{", b"\xff", b"[]"])
def test_rejects_invalid_json_and_still_serves_catalog(
    connection: HTTPConnection, body: bytes
) -> None:
    connection.request("POST", "/api/ask", body)
    response = connection.getresponse()
    assert response.status == 400
    assert "body" in json.loads(response.read())["error"]
    connection.request("GET", "/api/catalog")
    response = connection.getresponse()
    assert response.status == 200
    assert json.loads(response.read())["source"] == "demo"


@pytest.mark.parametrize("query", ["limit=%C2%B2", "limit=-1", "max_price=NaN", "max_price=inf"])
def test_rejects_invalid_search_numbers(connection: HTTPConnection, query: str) -> None:
    connection.request("GET", f"/api/search?{query}")
    response = connection.getresponse()
    assert response.status == 400
    assert "error" in json.loads(response.read())


def test_reports_unknown_api_route_as_json(connection: HTTPConnection) -> None:
    connection.request("GET", "/api/missing")
    response = connection.getresponse()
    assert response.status == 404
    assert response.getheader("Content-Type") == "application/json"
    assert json.loads(response.read())["error"] == "no route for GET /api/missing"


@pytest.mark.parametrize(
    "disconnect", [ConnectionAbortedError, BrokenPipeError, ConnectionResetError]
)
def test_server_tolerates_client_disconnect_while_sending(
    disconnect: type[ConnectionError], tmp_path: Path
) -> None:
    request = MagicMock(spec=socket)
    request.makefile.return_value = BytesIO(b"GET /api/catalog HTTP/1.0\r\n\r\n")
    request.sendall.side_effect = disconnect
    api = Api(to_csv(generate_catalog(2, random.Random(2))), ExtractiveModel(), 1)
    with build_server(api, "127.0.0.1", 0, tmp_path) as server:
        handler = make_handler(api, tmp_path)
        handler(request, ("127.0.0.1", 10000), server)
    request.sendall.assert_called_once()
