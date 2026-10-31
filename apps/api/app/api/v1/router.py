from fastapi import APIRouter
from app.api.v1.health import router as health_router

# Person A Routers
from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as users_router
from app.api.v1.enquiries import router as enquiries_router
from app.api.v1.blog import router as blog_router
from app.api.v1.settings import router as settings_router
from app.api.v1.audit_log import router as audit_log_router
from app.api.v1.events import router as events_router

# Person B Routers
from app.api.v1.treatments import router as treatments_router
from app.api.v1.faqs import router as faqs_router
from app.api.v1.stats import router as stats_router

# Person C Routers
from app.api.v1.stories import router as stories_router
from app.api.v1.success_rates import router as success_rates_router
from app.api.v1.pages import router as pages_router
from app.api.v1.media import router as media_router
from app.api.v1.consent import router as consent_router

api_v1_router = APIRouter()

# Health
api_v1_router.include_router(health_router, tags=["Health"])

# ------------------------------------------------------------------------------
# Person A: Auth, Users, Enquiries, Blog, Settings, Audit Log
# ------------------------------------------------------------------------------
api_v1_router.include_router(auth_router, prefix="/auth", tags=["Auth"])
api_v1_router.include_router(users_router, prefix="/users", tags=["Users"])
api_v1_router.include_router(enquiries_router, prefix="/enquiries", tags=["Enquiries"])
api_v1_router.include_router(blog_router, prefix="/blog", tags=["Blog"])
api_v1_router.include_router(settings_router, prefix="/settings", tags=["Settings"])
api_v1_router.include_router(audit_log_router, prefix="/audit-log", tags=["Audit Log"])
api_v1_router.include_router(events_router, prefix="/events", tags=["Conversion Events"])

# ------------------------------------------------------------------------------
# Person B: Treatments, FAQs, Site Stats
# ------------------------------------------------------------------------------
api_v1_router.include_router(treatments_router, prefix="/treatments", tags=["Treatments"])
api_v1_router.include_router(faqs_router, prefix="/faqs", tags=["FAQs"])
api_v1_router.include_router(stats_router, prefix="/stats", tags=["Site Stats"])

# ------------------------------------------------------------------------------
# Person C: Stories, Success Rates, Pages, Media Library, Consent
# ------------------------------------------------------------------------------
api_v1_router.include_router(stories_router, prefix="/stories", tags=["Success Stories"])
api_v1_router.include_router(success_rates_router, prefix="/success-rates", tags=["Success Rates"])
api_v1_router.include_router(pages_router, prefix="/pages", tags=["Static Pages"])
api_v1_router.include_router(media_router, prefix="/media", tags=["Media"])
api_v1_router.include_router(consent_router, prefix="/consent-version", tags=["Consent"])

