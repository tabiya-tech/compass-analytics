import logging
from abc import ABC, abstractmethod

from app.analytics.ab_tests.repository import IABTestsRepository
from app.analytics.ab_tests.types import ABTestsResponse
from app.auth.firebase import UserInfo
from app.users.service import IUserService

logger = logging.getLogger(__name__)


class IABTestsService(ABC):
    @abstractmethod
    async def get_ab_tests(self, institution_id: str | None, user_info: UserInfo) -> ABTestsResponse: ...


class ABTestsService(IABTestsService):
    def __init__(self, repository: IABTestsRepository, user_service: IUserService):
        self._repo = repository
        self._users = user_service

    async def get_ab_tests(self, institution_id: str | None, user_info: UserInfo) -> ABTestsResponse:
        # Count only the users of the institutions the caller may see, as every other analytics endpoint does.
        # resolve_scope raises UserNotProvisionedError / ForbiddenInstitutionError, which the route maps to 403.
        scope = await self._users.resolve_scope(user_info, institution_id)
        return await self._repo.get_ab_tests(scope.institution_ids)
