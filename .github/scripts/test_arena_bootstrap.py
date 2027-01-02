"""Rehearse the pinned publisher with a fake provider and no live credentials."""
import base64
import contextlib
import urllib.error
import hashlib
import io
import json
import os
from pathlib import Path
import tempfile
import textwrap
import unittest
from unittest.mock import patch

WORKFLOW = Path(__file__).resolve().parents[1] / "workflows/arena-bootstrap.yml"
BODY = WORKFLOW.read_text().split("shell: python3 -I {0}\n        run: |\n", 1)[1].split("\n      - name:", 1)[0]
PROGRAM = compile(textwrap.dedent(BODY), "arena-bootstrap.yml", "exec")
SHA = "a" * 40
PIN = "b" * 40
OLD = "00000000-1111-2222-3333-444444444444"
NEW = "11111111-2222-3333-4444-555555555555"
BASE = "https://api.cloudflare.com/client/v4/accounts/83e1ce4a70ea388693e8525a772ccefa/workers/scripts/turbotoot-arena"
VAULT = "https://app.infisical.com"
MODULE = ("export const revision='" + SHA + "'").encode()
BINDING = dict(name="ROOM", type="durable_object_namespace", class_name="TurboRace")


class Release(unittest.TestCase):
    def simulate(self, problem=""):
        self.writes = []
        self.reads = 0
        self.active = OLD
        self.staged = False
        self.exists = problem=="occupied"
        self.live = False
        env = dict(GITHUB_SHA=SHA, GITHUB_RUN_ID="42", GITHUB_RUN_ATTEMPT="1", ARTIFACT_ID="13",
                   MODULE_SHA256=hashlib.sha256(MODULE).hexdigest(), PREVIOUS="absent", GH_TOKEN="fixture",
                   ACTIONS_ID_TOKEN_REQUEST_URL="https://test.actions.githubusercontent.com/token",
                   ACTIONS_ID_TOKEN_REQUEST_TOKEN="fixture")
        if problem == "digest":
            env["MODULE_SHA256"] = "0"*64

        def respond(url, token=None, data=None, method=None, content=""):
            self.reads += 1
            if url.startswith("https://api.github.com/"):
                return dict(object=dict(sha=SHA))
            if url.startswith("https://test.actions.githubusercontent.com/"):
                c = dict(iss="https://token.actions.githubusercontent.com", aud=VAULT, repository="tsilva/turbotoot",
                         repository_id="1520966559", repository_owner_id="26742", actor_id="26742", run_attempt="1",
                         runner_environment="github-hosted", event_name="workflow_dispatch", ref="refs/heads/main",
                         sha=SHA, environment="Production", sub="repo:tsilva@26742/turbotoot@1520966559:environment:Production",
                         workflow_ref="tsilva/turbotoot/.github/workflows/arena-delivery.yml@refs/heads/main",
                         job_workflow_ref="tsilva/turbotoot/.github/workflows/arena-bootstrap.yml@"+PIN, job_workflow_sha=PIN)
                if problem == "actor":
                    c["actor_id"] = "0"
                return dict(value="test."+base64.urlsafe_b64encode(json.dumps(c).encode()).decode()+".fixture")
            if url == VAULT+"/api/v1/auth/oidc-auth/login":
                assert json.loads(data)["identityId"] == "80587f9e-5d96-45b6-bd8c-6b7817590b4b"
                return dict(accessToken="fixture")
            if url.startswith(VAULT+"/api/v4/secrets/TURBOTOOT_WORKER_TOKEN?"):
                return dict(secret=dict(workspace="1e4dc0c4-388a-4402-98e2-11e09fa0ce6d", secretKey="TURBOTOOT_WORKER_TOKEN",
                                        secretValue="synthetic-key", type="shared", environment="prod", secretPath="/"))
            assert (url == BASE or url.startswith(BASE+"/")) and token == "synthetic-key"
            path = url[len(BASE):]
            if method == "PUT":
                assert not self.exists and path=="" and MODULE not in data and b"new_sqlite_classes" in data
                self.writes.append("baseline")
                self.exists=True
                result = dict(deployment_id=OLD)
            elif not self.exists:
                assert path=="/settings"
                code = 10007 if problem!="wrong404" else 123
                raise urllib.error.HTTPError(url,404,"missing",{},io.BytesIO(json.dumps(dict(errors=[dict(code=code)])).encode()))
            elif method == "POST":
                self.writes.append(path)
                if path == "/subdomain":
                    assert self.active==NEW and json.loads(data)==dict(enabled=True,previews_enabled=False)
                    self.live=True
                    result = dict(enabled=True,previews_enabled=False)
                elif path == "/versions":
                    assert MODULE in data and b"synthetic-key" not in data and b"migrations" not in data
                    self.staged = True
                    result = dict(id=NEW)
                else:
                    assert path == "/deployments" and self.staged
                    assert json.loads(data)["versions"] == [dict(version_id=NEW, percentage=100)]
                    self.active = NEW
                    result = dict(id="deployed")
            elif path == "/deployments":
                version = NEW if problem == "drift" and self.staged else self.active
                result = dict(deployments=[dict(id="deployed", versions=[
                    dict(percentage=90 if problem=="split" else 100, version_id=version)])])
            elif path == "/settings":
                result = dict(compatibility_date="2026-10-01", bindings=[BINDING] if problem!="binding" else [])
            elif path == "/subdomain":
                result = dict(enabled=self.live or problem=="preview", previews_enabled=False)
            elif path == "/schedules":
                result = dict(schedules=[])
            elif path == "/versions/"+NEW:
                result = dict(id=NEW, annotations={"workers/message":SHA}, resources=dict(bindings=[BINDING]))
            else:
                raise AssertionError(path)
            return dict(success=True, result=result)

        class Response(io.BytesIO):
            def open(self, request, timeout):
                result = respond(request.full_url, request.get_header("Authorization", "").removeprefix("Bearer ") or None,
                                 request.data, request.get_method(), request.get_header("Content-type"))
                return io.BytesIO(json.dumps(result).encode())

        output = io.StringIO()
        with tempfile.TemporaryDirectory() as tmp, contextlib.chdir(tmp), patch.dict(os.environ,env,clear=True), \
                contextlib.redirect_stdout(output), patch("urllib.request.build_opener",return_value=Response()):
            Path("artifact").mkdir()
            Path("artifact/arena.mjs").write_bytes(MODULE)
            exec(PROGRAM, {})
        self.assertNotIn("synthetic-key",output.getvalue())
        receipt = json.loads(output.getvalue().splitlines()[-1])
        self.assertEqual((receipt["previous"], receipt["active"], receipt["traffic"]), (OLD,NEW,100))

    def test_promote(self):
        self.simulate()
        self.assertEqual(self.writes, ["baseline","/versions","/deployments","/subdomain"])

    def test_fail_closed(self):
        for problem in ("digest","actor","occupied","wrong404","binding","split","preview","drift"):
            with self.subTest(problem=problem), self.assertRaises(SystemExit):
                self.simulate(problem)
            expected = [] if problem in ("digest","actor","occupied","wrong404") else ["baseline"]
            if problem=="drift":
                expected.append("/versions")
            self.assertEqual(self.writes,expected)
            if problem=="digest":
                self.assertEqual(self.reads,0)


if __name__ == "__main__":
    unittest.main()
