import logging
from abc import ABC, abstractmethod

import sentry_sdk

from app.analytics.ab_tests.types import ABTestsResponse, CompassABTestsPayload
from app.shared.filters import INSTITUTION_IDS_PARAM
from common_libs.http_client.base import AsyncHttpClient, HttpClientError

logger = logging.getLogger(__name__)

UPSTREAM_PATH = "/analytics/ab-tests"


class IABTestsRepository(ABC):
    @abstractmethod
    async def get_ab_tests(self, institution_ids: list[str] | None) -> ABTestsResponse: ...


class CompassABTestsRepository(IABTestsRepository):
    """
    Fetches the A/B tests users were exposed to from the Compass upstream.

    Like the other analytics, the dashboard never errors: a genuine failure is reported to Sentry and degrades to no
    A/B tests with `degraded=True`, while a legitimately empty response is no A/B tests with `degraded=False`.
    """

    def __init__(self, http_client: AsyncHttpClient):
        self._client = http_client

    async def get_ab_tests(self, institution_ids: list[str] | None) -> ABTestsResponse:
        """
        :param institution_ids: the institutions in scope, or None for every institution. An empty scope is no
                                institution, so no A/B test: the upstream would read no `institution_ids` as everyone
        """
        if institution_ids is not None and not institution_ids:
            return ABTestsResponse(ab_tests=[], degraded=False)
        params = {INSTITUTION_IDS_PARAM: ",".join(institution_ids)} if institution_ids else {}

        try:
            data = await self._client.get(UPSTREAM_PATH, params=params)
        except HttpClientError as exc:
            logger.warning("Compass ab-tests request failed (%s): %s", exc.status_code, exc)
            sentry_sdk.capture_exception(exc)
            return ABTestsResponse(ab_tests=[], degraded=True)
        except Exception as exc:  # pylint: disable=broad-except
            logger.warning("Compass ab-tests request error: %s", exc)
            sentry_sdk.capture_exception(exc)
            return ABTestsResponse(ab_tests=[], degraded=True)

        if not data:
            return ABTestsResponse(ab_tests=[], degraded=False)

        try:
            parsed = CompassABTestsPayload.model_validate(data)
        except Exception as exc:  # pylint: disable=broad-except
            logger.warning("Compass ab-tests response failed validation: %s", exc)
            sentry_sdk.capture_exception(exc)
            return ABTestsResponse(ab_tests=[], degraded=True)

        return ABTestsResponse(ab_tests=parsed.ab_tests, degraded=False)
