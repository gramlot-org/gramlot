"""The conformance check of GC-230 against the reference adapter ``tests/http_server.py``."""
import json
import os
import subprocess
import sys
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from gramlot.server.conformance import BOOTSTRAP, OWNER_COOKIE, check_protocol

ROOT = Path(__file__).resolve().parents[1]


class ConformanceTests(unittest.TestCase):
    def serve(self, *options):
        """Start the reference adapter on the test pages and return its base URL."""
        environment = {**os.environ, "PYTHONPATH": os.pathsep.join([str(ROOT / "src"), os.environ.get("PYTHONPATH", "")])}
        process = subprocess.Popen([sys.executable, str(ROOT / "tests/http_server.py"), str(ROOT / "tests/fixtures/pages"),
                                    *options], stdout=subprocess.PIPE, text=True, env=environment)
        self.addCleanup(process.wait)
        self.addCleanup(process.stdout.close)
        self.addCleanup(process.kill)
        return process.stdout.readline().strip()

    def warm(self, base):
        """Make the first Source call of the adapter at ``base`` once, before a check with a short
        ``page_ttl``. The first Source call compiles the grammars of the collections, which can take
        longer than the ``page_ttl`` of the check. The renewal of GC-230 §010 occurs at the start of
        the call, thus the page can expire before the call answers."""
        with urlopen(base + "/") as response:
            config = json.loads(BOOTSTRAP.search(response.read().decode())[3])["config"]
            owner = response.headers["Set-Cookie"].split(";")[0].removeprefix(OWNER_COOKIE + "=")
        body = json.dumps({"id": "warm", "pageId": config["pageId"], "contentType": "source", "name": "main",
                           "params": {}}).encode()
        with urlopen(Request(base.removesuffix(urlsplit(base).path) + config["rpcUrl"], data=body, method="POST",
                             headers={"Content-Type": "application/json",
                                      "Cookie": f"{OWNER_COOKIE}={owner}"})) as response:
            self.assertEqual(response.status, 200)
        return base

    def test_reference_adapter_conforms(self):
        check_protocol(self.serve(), "/")

    def test_reference_adapter_conforms_below_a_mount_prefix_with_a_policy(self):
        check_protocol(self.serve("--prefix", "/mount", "--csp", "script-src 'nonce-{nonce}'"), "/")

    def test_a_page_is_renewed_by_use_and_expires_when_left_idle(self):
        check_protocol(self.warm(self.serve("--page-ttl", "3")), "/", page_ttl=3)

    def test_the_expiry_check_fails_when_the_adapter_ttl_is_not_the_one_given(self):
        base = self.warm(self.serve("--page-ttl", "3"))
        # A TTL given three times as long: the adapter expires the page before the first call.
        with self.assertRaisesRegex(AssertionError, r"^GC-230-010: a call at 0\.5 page_ttl"):
            check_protocol(base, "/", page_ttl=9)
        # A TTL given half as long: the idle page is still usable.
        with self.assertRaisesRegex(AssertionError, r"^GC-230-010: a call 1\.3 page_ttl after the previous call"):
            check_protocol(base, "/", page_ttl=1.5)

    def test_a_body_that_is_not_utf8_answers_400(self):
        base = self.serve()
        for path in ("/gramlot/rpc", "/gramlot/close"):
            with self.subTest(path=path), self.assertRaises(HTTPError) as raised:
                urlopen(Request(base + path, data=b"\xff", method="POST", headers={"Content-Type": "application/json"}))
            raised.exception.close()
            self.assertEqual(raised.exception.code, 400)

    def test_failure_names_the_rule(self):
        with self.assertRaisesRegex(AssertionError, r"^GC-230-115: "):
            check_protocol(self.serve(), "/gramlot-conformance-missing-page")

    def test_policy_without_the_nonce_fails(self):
        with self.assertRaisesRegex(AssertionError, r"^GC-230-140: "):
            check_protocol(self.serve("--csp", "script-src 'self'"), "/")


if __name__ == "__main__":
    unittest.main()
