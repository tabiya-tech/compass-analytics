import logging
from abc import ABC, abstractmethod

from app.analytics.modules.repository import IModulesRepository
from app.analytics.modules.types import (
    AB_TEST_FILTERABLE_MODULE_KEYS,
    MODULE_KEY_BUILD_YOUR_PROFILE,
    SUPPORTED_MODULE_KEYS,
    ModuleAnalyticsFilters,
    ModulesResponse,
)
from app.auth.firebase import UserInfo
from app.users.service import IUserService

logger = logging.getLogger(__name__)


class UnsupportedModuleError(Exception):
    """module_key is not one of the supported analytics modules"""


class ABTestFilterNotSupportedError(Exception):
    """An A/B test arm filter was given for a module whose upstream cannot apply it"""


class IModulesService(ABC):
    @abstractmethod
    async def get_module(self, module_key: str, filters: ModuleAnalyticsFilters, user_info: UserInfo) -> ModulesResponse: ...


class ModulesService(IModulesService):
    def __init__(self, repository: IModulesRepository, user_service: IUserService):
        self._repo = repository
        self._users = user_service

    async def get_module(self, module_key: str, filters: ModuleAnalyticsFilters, user_info: UserInfo) -> ModulesResponse:
        # Allow-list check happens before any DB or network call.
        if module_key not in SUPPORTED_MODULE_KEYS:
            raise UnsupportedModuleError(module_key)
        # Refused rather than ignored: everyone's figures would otherwise show as the arm's.
        if filters.ab_test_key is not None and module_key not in AB_TEST_FILTERABLE_MODULE_KEYS:
            raise ABTestFilterNotSupportedError(module_key)

        scope = await self._users.resolve_scope(user_info, filters.institution_id)

        if module_key == MODULE_KEY_BUILD_YOUR_PROFILE:
            return await self._repo.get_build_your_profile(scope.institution_ids, filters)
        if module_key == "job-readiness":
            return await self._repo.get_job_readiness(scope.institution_ids, filters)
        if module_key == "career-explorer":
            return await self._repo.get_career_explorer(scope.institution_ids, filters)
        if module_key == "jobs":
            return await self._repo.get_jobs(scope.institution_ids, filters)

        raise UnsupportedModuleError(module_key)  # unreachable — SUPPORTED_MODULE_KEYS guard above
