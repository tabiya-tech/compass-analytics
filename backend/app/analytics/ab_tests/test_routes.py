"""
End-to-end tests for GET /api/ab-tests.
"""
import json

import httpx
import jwt as pyjwt

_TEST_SECRET = "test-secret-key-long-enough-for-hs256"  # nosec B105 — HS256 signing key for forged test JWTs, not a credential

_AUTH_HEADER = {"Authorization": "Bearer " + pyjwt.encode(
    {"sub": "u1", "email": "user@example.com", "name": "Test User", "firebase": {"sign_in_provider": "password"}},
    key=_TEST_SECRET, algorithm="HS256")}

_GIVEN_AB_TESTS = {
    "ab_tests": [{
        "ab_test_key": "welcome_message",
        "bucket_version": 1,
        "unit": "user",
        "arms": [{"arm": "CONTROL", "exposed_users": 120}, {"arm": "FRIENDLY", "exposed_users": 118}],
    }],
}


class _RecordingTransport(httpx.MockTransport):
    """Stands in for the Compass upstream: answers with a payload, and records the request."""

    def __init__(self, payload: dict | None = None, *, status_code: int = 200, unreachable: bool = False):
        self.request: httpx.Request | None = None
        body = b"" if payload is None else json.dumps(payload).encode()

        def handler(request):
            self.request = request
            if unreachable:
                raise httpx.ConnectError("Compass API not available")
            return httpx.Response(status_code, content=body, headers={"content-type": "application/json"})

        super().__init__(handler)


class TestGetABTests:
    async def test_should_return_the_ab_tests_from_the_compass_api(self, make_ab_tests_client):
        # GIVEN the Compass API reports an A/B test with its exposed users
        transport = _RecordingTransport(_GIVEN_AB_TESTS)
        client = await make_ab_tests_client(transport)

        # WHEN the A/B tests are requested
        actual_response = await client.get("/api/ab-tests", headers=_AUTH_HEADER)

        # THEN expect them, as Compass reported them, and not degraded
        assert actual_response.status_code == 200
        assert actual_response.json() == {**_GIVEN_AB_TESTS, "degraded": False}
        # AND every institution to have been asked for, from the Compass A/B tests endpoint
        assert transport.request.url.path == "/analytics/ab-tests"
        assert not dict(transport.request.url.params)

    async def test_should_ask_for_the_resolved_institution_scope(self, make_ab_tests_client):
        # GIVEN an institution the caller may see
        given_institution_id = "aW5zdGl0dXRpb24tYQ"
        transport = _RecordingTransport(_GIVEN_AB_TESTS)
        client = await make_ab_tests_client(transport)

        # WHEN the A/B tests are requested for it
        actual_response = await client.get(f"/api/ab-tests?institution_id={given_institution_id}", headers=_AUTH_HEADER)

        # THEN expect only its users to have been counted upstream
        assert actual_response.status_code == 200
        assert dict(transport.request.url.params) == {"institution_ids": given_institution_id}

    async def test_should_reject_a_request_with_no_auth_header(self, make_ab_tests_client):
        # GIVEN a caller who is not signed in
        client = await make_ab_tests_client(_RecordingTransport(_GIVEN_AB_TESTS))

        # WHEN the A/B tests are requested
        actual_response = await client.get("/api/ab-tests")

        # THEN expect the request to be rejected with 401
        assert actual_response.status_code == 401


class TestGetABTestsWhenTheCompassApiFails:
    async def test_should_return_no_ab_tests_and_degraded_when_unreachable(self, make_ab_tests_client):
        # GIVEN the Compass API cannot be reached
        client = await make_ab_tests_client(_RecordingTransport(unreachable=True))

        # WHEN the A/B tests are requested
        actual_response = await client.get("/api/ab-tests", headers=_AUTH_HEADER)

        # THEN expect no A/B tests, flagged as degraded rather than an error
        assert actual_response.status_code == 200
        assert actual_response.json() == {"ab_tests": [], "degraded": True}

    async def test_should_return_no_ab_tests_and_degraded_on_an_error_status(self, make_ab_tests_client):
        # GIVEN the Compass API answers with a server error
        client = await make_ab_tests_client(_RecordingTransport({"detail": "boom"}, status_code=500))

        # WHEN the A/B tests are requested
        actual_response = await client.get("/api/ab-tests", headers=_AUTH_HEADER)

        # THEN expect no A/B tests, flagged as degraded
        assert actual_response.json() == {"ab_tests": [], "degraded": True}

    async def test_should_return_no_ab_tests_and_degraded_on_a_malformed_response(self, make_ab_tests_client):
        # GIVEN the Compass API answers in an unexpected shape
        client = await make_ab_tests_client(_RecordingTransport({"experiments": []}))

        # WHEN the A/B tests are requested
        actual_response = await client.get("/api/ab-tests", headers=_AUTH_HEADER)

        # THEN expect no A/B tests, flagged as degraded
        assert actual_response.json() == {"ab_tests": [], "degraded": True}

    async def test_should_return_no_ab_tests_not_degraded_on_an_empty_response(self, make_ab_tests_client):
        # GIVEN the Compass API answers with nothing
        client = await make_ab_tests_client(_RecordingTransport(None))

        # WHEN the A/B tests are requested
        actual_response = await client.get("/api/ab-tests", headers=_AUTH_HEADER)

        # THEN expect no A/B tests, as real data rather than a failure
        assert actual_response.json() == {"ab_tests": [], "degraded": False}
