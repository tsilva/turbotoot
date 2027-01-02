"""Credential-free cache and publisher regression checks."""

import hashlib
import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("edge", Path(__file__).with_name("verify_edge.py"))
edge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(edge)


class EdgeTests(unittest.TestCase):
    def setUp(self):
        self.config = {"productionDomains": ["example.test"], "r2": {
            "assetDomain": "assets.example.test", "cachedRoutes": {"/": 600}}}
        self.js = b"example()"
        self.sha = hashlib.sha256(self.js).hexdigest()
        self.url = f"https://assets.example.test/site-assets/{self.sha}/app.js?v={self.sha}"
        self.manifest = json.dumps({"objects": [{"url": self.url, "sha256": self.sha}]}).encode()
        self.digest = hashlib.sha256(self.manifest).hexdigest()
        self.html = f'<html data-release="gha-15-1"><script src="{self.url}"></script></html>'.encode()
        self.headers = {"link": "<https://assets.example.test>; rel=preconnect; crossorigin",
                        "cf-cache-status": "HIT", "content-type": "text/html",
                        "cache-control": "max-age=0, must-revalidate", "age": "1"}
        self.bypass = "DYNAMIC"
        self.static = {"cf-cache-status": "HIT", "cache-control": "public, max-age=31536000, immutable"}

    def fetch(self, url, headers=None):
        if url == self.url:
            return self.static, self.js
        if url == f"https://assets.example.test/site-assets/{self.digest}/publication.json?v={self.digest}":
            return self.static, self.manifest
        if url == "https://example.test/" and not headers:
            return self.headers, self.html
        self.assertTrue(headers or "?cache_probe=1" in url)
        return {"cf-cache-status": self.bypass}, self.html

    def check(self):
        with patch.object(edge, "get", self.fetch), patch.object(edge.time, "sleep"):
            edge.live(self.config, "gha-15-1", self.digest)

    def test_warm_and_uncached(self):
        self.check()
        self.config["r2"]["cachedRoutes"] = {}
        self.headers["cf-cache-status"] = "DYNAMIC"
        self.check()

    def test_public_probe_identifies_itself_and_rejects_challenges(self):
        with patch.object(edge.http.client, "HTTPSConnection") as factory:
            client = factory.return_value
            response = client.getresponse.return_value
            response.read.return_value = b"ok"
            response.status = 200
            response.getheader.return_value = None
            edge.get("https://assets-turbotoot.tsilva.eu/bundle?v=123")
            headers = client.request.call_args.kwargs["headers"]
            self.assertIn("TurboToot-Release-Verification", headers["User-Agent"])
            self.assertEqual(headers["Origin"], "https://turbotoot.tsilva.eu")
            edge.get("https://turbotoot.tsilva.eu/", {"Cookie": "cache_probe=1"})
            headers = client.request.call_args.kwargs["headers"]
            self.assertNotIn("Origin", headers)
            self.assertEqual(headers["Cookie"], "cache_probe=1")
            for status, value in [(403, None), (200, "challenge"), (403, "challenge")]:
                response.status = status
                response.getheader.return_value = value
                with self.assertRaisesRegex(ValueError, f"HTTP {status}, mitigated={value is not None}"):
                    edge.get(self.url)

    def test_stale_mixed_missing_and_wrong_bytes(self):
        good = self.html
        for html in (good.replace(b"gha-15", b"gha-14"), good.replace(b"app.js", b"other.js"),
                     good + b"gha-12-1", b"challenge"):
            self.html = html
            with self.assertRaises(ValueError):
                self.check()
        self.html = good
        self.js = b"obsolete"
        with self.assertRaises(ValueError):
            self.check()

    def test_requires_public_asset_preconnect_on_final_html(self):
        for link in ("", "<https://other.example.test>; rel=preconnect",
                     "<https://assets.example.test>; rel=preload"):
            with patch.dict(self.headers, {"link": link}), self.assertRaisesRegex(ValueError, "preconnect"):
                self.check()
        with patch.dict(self.headers, {"link": "<app.js>; rel=preload, " + self.headers["link"]}):
            self.check()

    def test_one_day_edge_lifetime(self):
        self.config["r2"]["cachedRoutes"] = {"/": 86400}
        with patch.dict(self.headers, {"age": "86399"}):
            self.check()
        with patch.dict(self.headers, {"age": "86401"}), self.assertRaises(ValueError):
            self.check()

    def test_cache_policy(self):
        for changed in ({"age": "601"}, {"cf-cache-status": "MISS"}, {"set-cookie": "x"},
                        {"cache-control": "public,max-age=31536000,immutable"}):
            with patch.dict(self.headers, changed), self.assertRaises(ValueError):
                self.check()
        self.bypass = "HIT"
        with self.assertRaises(ValueError):
            self.check()

    def test_pre_staging_receipt(self):
        result = dict(mode="full", manifestSha256=self.digest, assets=2, uploaded=1, reused=1, publicChecks=2)
        env = dict(ASSETS="888", MAPS="777", GITHUB_RUN_ID="15", GITHUB_RUN_ATTEMPT="1",
                   MANIFEST=self.digest, RECEIPT=json.dumps(result))
        self.assertEqual(edge.receipt(env), "gha-15-1")
        for invalid in ("", "{}", env["RECEIPT"] * 2):
            with self.assertRaises((ValueError, KeyError)):
                edge.receipt(env | {"RECEIPT": invalid})
        for changed in ({"assets": 3}, {"uploaded": -1}, {"publicChecks": 0}, {"mode": "storage"},
                        {"manifestSha256": "b" * 64}, {"reused": True}):
            with self.assertRaises(ValueError):
                edge.receipt(env | {"RECEIPT": json.dumps(result | changed)})
