"""Run with python app.py. Only local connections are accepted."""
import json
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from routing import graph_for, load, solve

CAMPUS, MODEL = load()
WEB = Path(__file__).parent / "web"
FILES = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
         "/app.js": ("app.js", "text/javascript")}


def route(query):
    params = parse_qs(query)
    start, goal = params["start"][0], params["goal"][0]
    count = int(params["people"][0])
    closed = {int(i) for i in params.get("closed", [])}
    if not 0 <= count <= 30 or not closed.issubset(range(len(CAMPUS["paths"]))):
        raise ValueError
    graph = graph_for(CAMPUS, MODEL, count, closed)
    if "seconds" in params:
        measured = float(params["seconds"][0])
        if not 1 <= measured <= 3600:
            raise ValueError
        a, b = CAMPUS["busy_path"]
        if b in graph[a]:
            graph[a][b] = graph[b][a] = measured
    if start not in graph or goal not in graph:
        raise ValueError
    return solve(graph, start, goal)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path)
        mime = "application/json"
        if url.path in FILES:
            name, mime = FILES[url.path]
            body = (WEB / name).read_bytes()
        elif url.path == "/api/campus":
            body = json.dumps(dict(**CAMPUS, model=MODEL)).encode()
        elif url.path == "/api/route":
            try:
                body = json.dumps(route(url.query)).encode()
            except (KeyError, ValueError):
                return self.send_error(400, "Invalid route parameters")
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        address = f"http://127.0.0.1:{server.server_port}/"
        print("CampusRoute running at", address, flush=True)
        if "--no-browser" not in sys.argv:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
