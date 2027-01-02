"""Loopback fixture with a second, explicitly simulated, static cache policy."""
import os
import sys
from pathlib import Path
sys.path.insert(0, str(Path("tests").resolve()))
import http_server as host
from gramlot.collections.typst import mygramlot as typst
from gramlot.collections.barcodes import mygramlot as barcodes
from gramlot.collections.selection_trial import mygramlot as selection

original = host.Handler.dispatch
send = host.Handler.send_header

def dispatch(self):
    for c in (typst, barcodes, selection):
        for f in c.files:
            if f.startswith("assets/") and f.endswith((".css", ".js")) and self.path == self.server.gramlot.collection_url(c, f):
                return self.reply(200, c.resource(f).read_bytes(), host.MEDIA_TYPES[Path(f).suffix])
    return original(self)

def header(self, name, value):
    if os.environ.get("CACHE") == "yes" and name == "Cache-Control" and self.command == "GET" and self.path.endswith((".css", ".js")):
        value = "private, max-age=300"
    send(self, name, value)

host.Handler.do_GET = dispatch
host.Handler.send_header = header
host.main()
