from fastapi import APIRouter, Response
from pydantic import Field

from app import synthesis
from app.agents.extractor import SAMPLE
from app.config import settings
from app.core.orchestrator import analyze_request
from app.design import design_mode, valid_sector
from app.discovery import classify, profiles
from app.intake import project_concepts
from app.schemas.project import (
    Analysis,
    ErrorResponse,
    Health,
    Request,
)
from app.services.inference import Failure, generate

router = APIRouter(prefix="/api")


@router.get("/health")
def health(response: Response) -> Health:
    response.headers["X-Max-Request-Length"] = str(settings.max_request_length)
    return Health(status="ok", mode=settings.llm_mode)


@router.get("/sample")
def sample() -> Request:
    return Request(client_request=SAMPLE)


@router.post(
    "/analyze",
    responses={s: {"model": ErrorResponse} for s in (413, 422, 429, 502, 503, 504)},
)
async def analyze(body: Request) -> Analysis:
    return await analyze_request(body.client_request)


class GuestDesignRequest(Request):
    industry: str = Field(default="", max_length=60)
    consent: bool = False


@router.post("/guest/designs")
async def guest_designs(body: GuestDesignRequest):
    """Stateless previews, including on deployments without account storage."""
    text = body.client_request
    if not text.strip():
        raise Failure(422, "empty", "Enter a client request.")
    if len(text) > settings.max_request_length:
        raise Failure(
            413,
            "too_long",
            f"Limit your request to {settings.max_request_length} characters.",
        )
    industry = body.industry.strip() or classify(text)
    if not valid_sector(industry):
        raise Failure(
            422,
            "industry",
            "Enter a public industry name without links or contact details.",
        )
    if body.consent:
        if settings.llm_mode != "live":
            raise Failure(
                409, "unavailable", "AI is unavailable. Use the local preview instead."
            )
        result = await synthesis.designs(text, industry, generate)
    else:
        product = profiles.get(industry, profiles["General business"])[3]
        result = {
            "concepts": project_concepts(industry, product, text, "Your business")
        }
    return {**result, "industry": industry, "designMode": design_mode(text)}
