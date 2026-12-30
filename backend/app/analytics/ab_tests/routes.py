import logging
from http import HTTPStatus
from typing import Union

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.analytics.ab_tests.service import IABTestsService
from app.analytics.ab_tests.types import ABTestsResponse
from app.analytics.dependencies import get_ab_tests_service
from app.auth.errors import InvalidTokenErrorResponse
from app.auth.firebase import Authentication, UserInfo
from app.casbin.requires import CasbinAPIRouter, make_requires
from app.errors import ForbiddenInstitutionErrorResponse
from app.users.dependencies import get_role_repository, get_user_role_repository
from app.users.errors import ForbiddenInstitutionError, NotProvisionedForbiddenErrorResponse, UserNotProvisionedError
from app.users.types import Action, Subject

logger = logging.getLogger(__name__)


def add_ab_tests_routes(router: APIRouter, auth: Authentication) -> None:
    get_user_info = auth.get_user_info()
    requires = make_requires(get_user_info, get_role_repository, get_user_role_repository)

    ab_tests_router = CasbinAPIRouter(requires_factory=requires)

    @ab_tests_router.get(
        "/ab-tests",
        response_model=ABTestsResponse,
        description="The A/B tests users were exposed to, with the users exposed to each arm. Compare the arms of one "
                    "with the `ab_test_key` and `arm` filters of `/modules/build-your-profile`.",
        responses={
            HTTPStatus.UNAUTHORIZED: {"model": InvalidTokenErrorResponse, "description": "Missing or invalid authentication token."},
            HTTPStatus.FORBIDDEN: {
                "model": Union[NotProvisionedForbiddenErrorResponse, ForbiddenInstitutionErrorResponse],
                "description": "User has not been provisioned with dashboard access, or does not have access to the requested institution.",
            },
        },
    )
    @requires(Subject.DASHBOARD, Action.VIEW, resolves_scope=True)
    async def get_ab_tests(
        institution_id: str | None = Query(None, description="Drill down to a single institution"),
        user_info: UserInfo = Depends(get_user_info),
        service: IABTestsService = Depends(get_ab_tests_service),
    ) -> ABTestsResponse:
        try:
            return await service.get_ab_tests(institution_id, user_info)
        except UserNotProvisionedError as exc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your access has not been provisioned yet.",
            ) from exc
        except ForbiddenInstitutionError as exc:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to the requested institution.",
            ) from exc

    router.include_router(ab_tests_router)
