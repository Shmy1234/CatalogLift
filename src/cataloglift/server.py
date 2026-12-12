import json
import mimetypes
from contextlib import suppress
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

from cataloglift.api import Api, Request, Response
from cataloglift.payloads import Payload

MAX_BODY_BYTES = 5 * 1024 * 1024
BAD_REQUEST = 400
TOO_LARGE = 413
NOT_FOUND = 404
OK = 200


def static_file(root: Path | None, path: str) -> Path | None:
    if root is None:
        return None
    base = root.resolve()
    candidate = (base / path.lstrip("/")).resolve()
    if candidate.is_file() and candidate.is_relative_to(base):
        return candidate
    index = base / "index.html"
    return index if index.is_file() else None


def read_request_body(handler: BaseHTTPRequestHandler) -> bytes | Response:
    try:
        length = int(handler.headers.get("Content-Length", "0"))
        if length < 0:
            raise ValueError
    except ValueError:
        return Response(BAD_REQUEST, {"error": "invalid Content-Length"})
    if length > MAX_BODY_BYTES:
        return Response(TOO_LARGE, {"error": "body larger than 5 MB"})
    return handler.rfile.read(length) if length else b""


class LocalRequestHandler(BaseHTTPRequestHandler):
    def handle(self) -> None:
        with suppress(ConnectionError):
            super().handle()


def make_handler(api: Api, web_root: Path | None) -> type[BaseHTTPRequestHandler]:
    class Handler(LocalRequestHandler):
        def do_GET(self) -> None:
            self._dispatch("GET")

        def do_POST(self) -> None:
            self._dispatch("POST")

        def _dispatch(self, method: str) -> None:
            parts = urlsplit(self.path)
            if not parts.path.startswith("/api/"):
                self._static(parts.path)
                return
            body = read_request_body(self)
            if isinstance(body, Response):
                self._json(body)
                return
            request = Request(dict(parse_qsl(parts.query)), body)
            self._json(api.handle(method, parts.path, request))

        def _json(self, response: Response) -> None:
            data = json.dumps(response.body, allow_nan=False).encode()
            self._send(response.status, "application/json", data)

        def _static(self, path: str) -> None:
            target = static_file(web_root, path)
            if target is None:
                message: Payload = {"error": "web app not built; run npm --prefix web run build"}
                self._json(Response(NOT_FOUND, message))
                return
            kind = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
            self._send(OK, kind, target.read_bytes())

        def _send(self, status: int, kind: str, data: bytes) -> None:
            self.send_response(status)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    return Handler


def build_server(api: Api, host: str, port: int, web_root: Path | None) -> ThreadingHTTPServer:
    return ThreadingHTTPServer((host, port), make_handler(api, web_root))
