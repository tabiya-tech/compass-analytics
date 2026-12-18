"""
Tests for CompassABTestsRepository, against a stand-in for the Compass upstream.
"""
from unittest.mock import AsyncMock

import pytest

from app.analytics.ab_tests.repository import CompassABTestsRepository
from app.analytics.ab_tests.types import ABTestsResponse
from common_libs.http_client.base import AsyncHttpClient

_GIVEN_PAYLOAD = {"ab_tests": [{
    "ab_test_key": "welcome_message",
    "bucket_version": 1,
    "unit": "user",
    "arms": [{"arm": "CONTROL", "exposed_users": 120}, {"arm": "FRIENDLY", "exposed_users": 118}],
}]}


def _repository_with_upstream() -> tuple[CompassABTestsRepository, AsyncMock]:
    upstream = AsyncMock(spec=AsyncHttpClient)
    upstream.get.return_value = _GIVEN_PAYLOAD
    return CompassABTestsRepository(upstream), upstream


class TestGetABTestsScope:
    async def test_should_return_no_ab_tests_for_an_empty_scope_without_asking_the_upstream(self):
        # GIVEN a scope of no institution
        repository, upstream = _repository_with_upstream()
        given_institution_ids: list[str] = []

        # WHEN the A/B tests are requested for it
        actual = await repository.get_ab_tests(given_institution_ids)

        # THEN expect no A/B test, as a real empty answer
        assert actual == ABTestsResponse(ab_tests=[], degraded=False)
        # AND the upstream not to be asked, since it would read no institutions as every institution
        upstream.get.assert_not_awaited()

    @pytest.mark.parametrize("given_institution_ids, expected_params", [
        (None, {}),
        (["inst-a", "inst-b"], {"institution_ids": "inst-a,inst-b"}),
    ], ids=["every institution", "some institutions"])
    async def test_should_ask_the_upstream_for_the_scope(self, given_institution_ids, expected_params):
        # GIVEN a scope of every institution, or of some
        repository, upstream = _repository_with_upstream()

        # WHEN the A/B tests are requested for it
        actual = await repository.get_ab_tests(given_institution_ids)

        # THEN expect the upstream to be asked for that scope, and its A/B tests returned
        assert upstream.get.await_args.kwargs["params"] == expected_params
        assert [ab_test.ab_test_key for ab_test in actual.ab_tests] == ["welcome_message"]
