from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# These models parse JSON from the Compass upstream (`GET /analytics/ab-tests`): extra="forbid" makes schema drift fail
# loudly at the boundary, and frozen makes them immutable once built.


class ABTestArm(BaseModel):
    """One arm of an A/B test, and how many users were exposed to it."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    arm: str
    exposed_users: int = Field(ge=0, description="In a session-based A/B test, a user exposed to several arms counts in each")


class ABTest(BaseModel):
    """An A/B test users were exposed to, in its latest bucket version."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    ab_test_key: str
    bucket_version: int = Field(ge=0, description="Raising it assigns everyone again; only the latest one is counted")
    unit: Literal["user", "session"] = Field(description="Whether each user, or each of their sessions, gets an arm")
    arms: list[ABTestArm]


class CompassABTestsPayload(BaseModel):
    """Raw shape returned by the upstream call — no `degraded` field, that's added locally."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    ab_tests: list[ABTest]


class ABTestsResponse(BaseModel):
    """The A/B tests users in scope were exposed to — what the frontend lists and compares the arms of."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    ab_tests: list[ABTest]
    degraded: bool = Field(description="True when the upstream failed and the empty list is a fallback, not real data")
