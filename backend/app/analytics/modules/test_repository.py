"""
Tests for CompassModulesRepository, against a stand-in for the Compass upstream.
"""
from datetime import date
from unittest.mock import AsyncMock

from app.analytics.modules.repository import CompassModulesRepository
from app.analytics.modules.types import ModuleAnalyticsFilters
from common_libs.http_client.base import AsyncHttpClient


class TestGetBuildYourProfileScope:
    async def test_should_return_no_figures_for_an_empty_scope_without_asking_the_upstream(self):
        # GIVEN a scope of no institution
        given_institution_ids: list[str] = []
        # AND an arm of an A/B test to limit the figures to
        given_filters = ModuleAnalyticsFilters(
            start_date=date(2026, 1, 1), end_date=date(2026, 6, 30), granularity="month",
            ab_test_key="welcome_message", arm="FRIENDLY",
        )
        upstream = AsyncMock(spec=AsyncHttpClient)
        repository = CompassModulesRepository(upstream)

        # WHEN Build Your Profile is requested for it
        actual = await repository.get_build_your_profile(given_institution_ids, given_filters)

        # THEN expect no figures, as a real empty answer
        assert actual.summary.started_users == 0
        assert actual.degraded is False
        # AND the upstream not to be asked, since it would read no institutions as every institution
        upstream.get.assert_not_awaited()
