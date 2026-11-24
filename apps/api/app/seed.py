"""
Sample data for local development and staging: `python -m app.cli seed`.

Safe to re-run: rows are matched by slug (or filename / email) and only missing ones are
added. Nothing is deleted, and the only update is swapping old generated colour placeholders
for the stock photos in app/seed_photos/. Images are uploaded through the media service, so
object storage must be running (MinIO locally: `make docker-up`).

All people, emails and phone numbers are fictional.
"""

import io
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import HTTPException, UploadFile
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.datastructures import Headers

from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.models.conversion_event import ConversionEvent
from app.models.enquiry import Enquiry
from app.models.media import Media, MediaAttachment
from app.models.page import Page
from app.models.page_version import PageVersion
from app.models.review import Review
from app.models.slug_redirect import SlugRedirect
from app.models.success_story import SuccessStory
from app.models.treatment import Treatment
from app.models.user import User
from app.schemas.review import CONSENT_VERSION as REVIEW_CONSENT_VERSION
from app.services.media import media_service
from app.services.pages import snapshot_legal_version


def _body(*paragraphs: str) -> dict[str, Any]:
    """TipTap document JSON (the format RichTextRenderer reads): one paragraph per string."""
    return {
        "type": "doc",
        "content": [
            {"type": "paragraph", "content": [{"type": "text", "text": p}]} for p in paragraphs
        ],
    }


def _h2(text: str) -> dict[str, Any]:
    """A Heading 2. On legal pages each one starts a numbered section."""
    return {"type": "heading", "attrs": {"level": 2}, "content": [{"type": "text", "text": text}]}


def _ul(*items: str) -> dict[str, Any]:
    """A bullet list, one item per string."""
    return {
        "type": "bulletList",
        "content": [{"type": "listItem", "content": _body(item)["content"]} for item in items],
    }


def _link(text: str, href: str) -> dict[str, Any]:
    """A linked run of text, for _p."""
    return {"type": "text", "text": text, "marks": [{"type": "link", "attrs": {"href": href}}]}


def _p(*parts: str | dict[str, Any]) -> dict[str, Any]:
    """A paragraph mixing plain text (strings) and _link runs."""
    runs = [{"type": "text", "text": p} if isinstance(p, str) else p for p in parts]
    return {"type": "paragraph", "content": runs}


SEED_PHONE = ("+91 98765 43210", "tel:+919876543210")
SEED_EMAIL = ("care@matsalyaivf.com", "mailto:care@matsalyaivf.com")


def _doc(*blocks: str | dict[str, Any]) -> dict[str, Any]:
    """A TipTap document from paragraphs (plain strings) and _h2 / _ul blocks."""
    return {
        "type": "doc",
        "content": [_body(b)["content"][0] if isinstance(b, str) else b for b in blocks],
    }


# ------------------------------------------------------------------------------
# Sample data
# ------------------------------------------------------------------------------
# Stock photos in app/seed_photos/ (see the README there). The caption is used when the photo
# is in a page gallery.
SEED_PHOTOS_DIR = Path(__file__).parent / "seed_photos"

SEED_IMAGES: list[dict[str, Any]] = [
    # Treatment photos: face-free and true to the treatment. "replaces" is the alt text of the
    # photo they replaced, so databases seeded with that one get the new photo too.
    {
        "filename": "seed-ivf.jpg",
        "alt_text": "Gloved hand placing a culture dish under a laboratory microscope",
        "caption": "Embryo culture under the microscope",
        "replaces": "Our team during an egg collection procedure",
    },
    {
        "filename": "seed-iui.jpg",
        "alt_text": "Doctor in a white coat writing notes on a clipboard",
        "replaces": "A couple holding hands for support",
    },
    {
        "filename": "seed-icsi.jpg",
        "alt_text": "Close-up of laboratory microscope lenses above the stage",
        "replaces": "Specialists working together in the lab",
    },
    {
        "filename": "seed-egg-freezing.jpg",
        "alt_text": "Rows of small sample tubes in a laboratory rack",
        "replaces": "Labelled sample vials ready for freezing",
    },
    {"filename": "seed-story-1.jpg", "alt_text": "A newborn's tiny feet wrapped in a soft towel"},
    {"filename": "seed-story-2.jpg", "alt_text": "A baby sleeping peacefully"},
    {"filename": "seed-story-3.jpg", "alt_text": "A smiling baby with bright blue eyes"},
    {"filename": "seed-story-4.jpg", "alt_text": "A happy father carrying his two young children"},
    {
        "filename": "seed-facility-lab.jpg",
        "alt_text": "Samples being prepared in our embryology lab",
        "caption": "Our embryology lab",
    },
    {
        "filename": "seed-facility-room.jpg",
        "alt_text": "A bright, modern consultation room",
        "caption": "Private consultation rooms",
    },
    {
        "filename": "seed-facility-reception.jpg",
        "alt_text": "The bright reception area",
        "caption": "Welcoming reception",
    },
    {
        "filename": "seed-facility-procedure.jpg",
        "alt_text": "A clean, well-equipped procedure room",
        "caption": "Procedure room",
    },
    {
        "filename": "seed-facility-recovery.jpg",
        "alt_text": "Comfortable beds in the recovery ward",
        "caption": "Recovery ward",
    },
    {
        "filename": "seed-facility-theatre.jpg",
        "alt_text": "Our team in the egg collection theatre",
        "caption": "Egg collection theatre",
    },
    {
        "filename": "seed-about-centre.jpg",
        "alt_text": "The Matsalya centre building",
        "caption": "Our centre",
    },
    {
        "filename": "seed-about-nursing.jpg",
        "alt_text": "A smiling member of our nursing team",
        "caption": "Our friendly nursing team",
    },
    {
        "filename": "seed-about-checkup.jpg",
        "alt_text": "A nurse checking a patient's blood pressure",
        "caption": "Regular check-ups at every stage",
    },
]

IMAGE_CAPTIONS = {i["filename"]: i["caption"] for i in SEED_IMAGES if "caption" in i}

# Alt text the old generated placeholders had; those images are swapped for the photos on re-seed
OLD_PLACEHOLDER_ALT = "Placeholder image:"

SEED_PAGES: list[dict[str, Any]] = [
    {
        "slug": "about",
        "title": "About Matsalya",
        "body": _body(
            "Matsalya is a fertility centre that supports couples and individuals through "
            "every step of their treatment journey.",
            "Our team explains each option clearly so you can make informed decisions.",
        ),
        "gallery": ["seed-about-centre.jpg", "seed-about-nursing.jpg", "seed-about-checkup.jpg"],
        "meta_title": "About Matsalya IVF Centre",
        "meta_description": "Learn about Matsalya, our team and our approach to fertility care.",
    },
    {
        "slug": "facility",
        "title": "Our facility",
        "body": _body(
            "An in-house embryology laboratory, private consultation rooms and a comfortable "
            "recovery area, all under one roof.",
        ),
        "old_bodies": [
            _body(
                "Our centre includes an in-house embryology lab, private consultation rooms and "
                "a comfortable recovery area.",
            )
        ],
        # The first four photos illustrate the lab, consultation room, recovery and waiting
        # rows on the Facility page, in this order
        "gallery": [
            "seed-facility-lab.jpg",
            "seed-facility-room.jpg",
            "seed-facility-recovery.jpg",
            "seed-facility-reception.jpg",
            "seed-facility-procedure.jpg",
            "seed-facility-theatre.jpg",
        ],
        # Galleries earlier seeds created; one still exactly like this is rebuilt as "gallery"
        "old_galleries": [
            [
                "seed-facility-reception.jpg",
                "seed-facility-lab.jpg",
                "seed-facility-room.jpg",
                "seed-facility-procedure.jpg",
                "seed-facility-recovery.jpg",
                "seed-facility-theatre.jpg",
            ],
            ["seed-facility-lab.jpg", "seed-facility-room.jpg"],
            [
                "seed-facility-lab.jpg",
                "seed-facility-room.jpg",
                "seed-facility-reception.jpg",
                "seed-facility-procedure.jpg",
                "seed-facility-recovery.jpg",
                "seed-ivf.jpg",
            ],
        ],
        "meta_title": "Facility Tour | Matsalya",
        "meta_description": "See the embryology lab and consultation rooms at Matsalya.",
    },
    {
        "slug": "second-opinion",
        "title": "Get a Second Opinion",
        "body": _body(
            "If you have had treatment elsewhere, our specialists can review your reports and "
            "discuss possible next steps with you.",
        ),
        "is_medical": True,
        "meta_title": "Second Opinion | Matsalya",
        "meta_description": "Book a second-opinion consultation on your fertility treatment.",
    },
    {
        "slug": "privacy-policy",
        "title": "Privacy Policy",
        # Text before the first heading is the "In short" box; each heading is a numbered section
        "body": _doc(
            _ul(
                "We ask only for your name, phone number and email.",
                "Please do not share medical history in the form.",
                "We use your details only to contact you about your request.",
                "We never sell your information.",
            ),
            _h2("What we collect"),
            "When you use Book Your Consultation we collect your name, phone number and email "
            "address. You may also give a preferred language and a short message. We also note "
            "which page you used the form on.",
            "We do not ask for medical history, reports or any files through this website.",
            _h2("Please do not share medical history"),
            "The message box is for short notes only, such as a good time to call. Please do "
            "not write medical history, test results or treatment details in the form. We will "
            "talk about those privately when we call you.",
            _h2("How we use it"),
            _ul(
                "To email you a confirmation that your request has reached us",
                "To call you and arrange a consultation",
                "To understand which pages help people reach us, in aggregate",
            ),
            "We do not use your details for anything else, and we never sell them.",
            _h2("Who can see it"),
            "Your request is visible only to our authorised team members who handle enquiries. "
            "Our website and email providers process it on our behalf and are bound to keep it "
            "confidential.",
            _h2("How long we keep it"),
            "We keep your request only for as long as it is needed to respond to you. After that "
            "it is anonymised, so it can no longer be linked to you.",
            _h2("Cookies and analytics"),
            "We use a small number of cookies to keep the site working and to count visits and "
            "phone-button taps. These do not identify you personally.",
            _h2("Your choices"),
            _p(
                "You can ask us at any time to see, correct or delete the details you gave us. "
                "Call us or write to ",
                _link(*SEED_EMAIL),
                " and we will help.",
            ),
            _h2("Contact us"),
            _p(
                "If you have a question about this policy, call ",
                _link(*SEED_PHONE),
                " during OPD hours, Monday to Saturday, 9 am to 6 pm.",
            ),
        ),
        # Text earlier seeds wrote: a database still holding it gets the text above
        "old_bodies": [
            _body(
                "We collect your name, phone number, email and message only to respond to your "
                "consultation request.",
                "We do not sell your data. You can ask us to delete your details at any time.",
            )
        ],
        "is_legal": True,
        "meta_title": "Privacy Policy | Matsalya",
        "meta_description": "How we handle the details you share with us, in plain words.",
    },
    {
        "slug": "terms",
        "title": "Terms of Service",
        "body": _doc(
            _h2("About this website"),
            "This website gives general information about Matsalya IVF Hospital and its "
            "services. It does not replace a consultation with a qualified medical professional.",
            _h2("No promised results"),
            "Treatment outcomes vary from person to person. Nothing on this website is a promise "
            "of a particular result, and information here is not personal medical advice.",
            _h2("Requests, not bookings"),
            "Submitting Book Your Consultation sends us a request. A consultation is confirmed "
            "only after our team has called you and agreed a time with you.",
            _h2("Stories shared with consent"),
            "Patient stories are shared with the written consent of the people involved. If a "
            "family wishes to withdraw their story, they can call us and we will remove it.",
            _h2("Using this website"),
            _ul(
                "Please give accurate details when you contact us",
                "Please do not misuse the site or try to disrupt it",
                "Content on this site belongs to Matsalya and may not be copied for commercial use",
            ),
            _h2("Links to other sites"),
            "We may link to other websites for your convenience. We are not responsible for "
            "their content or their privacy practices.",
            _h2("Changes to these terms"),
            "We may update these terms from time to time. The date at the top of this page shows "
            "when they were last changed.",
            _h2("Contact us"),
            _p(
                "Questions about these terms? Call ",
                _link(*SEED_PHONE),
                " or write to ",
                _link(*SEED_EMAIL),
                ".",
            ),
        ),
        "old_bodies": [
            _body(
                "Information on this website is for general guidance and is not a substitute for "
                "a consultation.",
            )
        ],
        "is_legal": True,
        "meta_title": "Terms of Service | Matsalya",
        "meta_description": "The simple ground rules for using this website.",
    },
]

# The hub group of each sample treatment (the migration sets the same for existing databases)
SEED_TREATMENT_CATEGORIES = {
    "iui": "women",
    "egg-freezing": "women",
    "icsi": "men",
    "ivf": "advanced",
    "fertility-evaluation": "advanced",
    "counselling": "advanced",
}

SEED_TREATMENTS: list[dict[str, Any]] = [
    {
        "slug": "ivf",
        "title": "IVF (In Vitro Fertilisation)",
        "short_description": "Eggs and sperm are combined in the lab and an embryo is "
        "transferred to the uterus.",
        "image": "seed-ivf.jpg",
        "who_its_for": [
            {
                "title": "Blocked or damaged fallopian tubes",
                "text": "Fertilisation happens in the lab, so the tubes are not needed.",
            },
            {
                "title": "Unexplained infertility after other treatments",
                "text": "IVF may be considered when simpler treatments such as IUI have not worked.",
            },
            {
                "title": "Low sperm count or motility",
                "text": "IVF needs fewer sperm than natural conception, and ICSI can be added.",
            },
        ],
        "process_steps": [
            {"title": "Consultation", "description": "Review history, tests and options."},
            {"title": "Ovarian stimulation", "description": "Medication to grow several eggs."},
            {"title": "Egg retrieval", "description": "A short procedure under sedation."},
            {"title": "Fertilisation", "description": "Eggs and sperm are combined in the lab."},
            {"title": "Embryo transfer", "description": "An embryo is placed in the uterus."},
        ],
        "body": _body("IVF is one of the most widely used fertility treatments."),
    },
    {
        "slug": "iui",
        "title": "IUI (Intrauterine Insemination)",
        "short_description": "Prepared sperm is placed directly in the uterus around ovulation.",
        "image": "seed-iui.jpg",
        "who_its_for": [
            {
                "title": "Mild male-factor infertility",
                "text": "Washed, concentrated sperm can help when count or motility is slightly low.",
            },
            {
                "title": "Cervical factor",
                "text": "Placing sperm directly in the uterus bypasses the cervix.",
            },
            {
                "title": "Use of donor sperm",
                "text": "IUI is a common, simple way to use donor sperm.",
            },
        ],
        "process_steps": [
            {"title": "Cycle monitoring", "description": "Track ovulation with scans."},
            {"title": "Sperm preparation", "description": "The sample is washed in the lab."},
            {"title": "Insemination", "description": "A quick, usually painless procedure."},
        ],
        "body": _body("IUI is often tried before moving on to IVF."),
    },
    {
        "slug": "icsi",
        "title": "ICSI (Intracytoplasmic Sperm Injection)",
        "short_description": "A single sperm is injected into each egg as part of IVF.",
        "image": "seed-icsi.jpg",
        "who_its_for": [
            {
                "title": "Very low sperm count",
                "text": "Only one sperm is needed for each egg.",
            },
            {
                "title": "Previous fertilisation failure with IVF",
                "text": "Injecting the sperm can help when eggs did not fertilise in an earlier cycle.",
            },
        ],
        "process_steps": [
            {"title": "IVF stimulation", "description": "Same first steps as IVF."},
            {"title": "Sperm injection", "description": "One sperm is injected into each egg."},
            {"title": "Embryo transfer", "description": "An embryo is placed in the uterus."},
        ],
        "body": _body("ICSI is performed by embryologists in the lab."),
    },
    {
        "slug": "egg-freezing",
        "title": "Egg Freezing",
        "short_description": "Eggs are collected and frozen for possible use in the future.",
        "image": "seed-egg-freezing.jpg",
        "who_its_for": [
            {
                "title": "Planning pregnancy later",
                "text": "Frozen eggs keep the quality they had at the age they were frozen.",
            },
            {
                "title": "Before medical treatment such as chemotherapy",
                "text": "Some treatments can harm the ovaries, so eggs may be frozen beforehand.",
            },
        ],
        "process_steps": [
            {"title": "Stimulation", "description": "Medication to grow several eggs."},
            {"title": "Egg retrieval", "description": "A short procedure under sedation."},
            {"title": "Vitrification", "description": "Eggs are rapidly frozen and stored."},
        ],
        "body": _body("Frozen eggs can be stored for several years."),
    },
    {
        "slug": "fertility-evaluation",
        "title": "Fertility Evaluation",
        "short_description": "A complete check of both partners' fertility, so you understand "
        "where you stand before deciding on any treatment.",
        "image": "seed-about-checkup.jpg",
        "who_its_for": [
            {
                "title": "Trying for a year or more",
                "text": "Or six months or more if you are over 35.",
            },
            {
                "title": "Irregular or painful periods",
                "text": "Cycles that are hard to predict, or very painful, can affect fertility.",
            },
            {
                "title": "Planning ahead",
                "text": "Couples who want to understand their fertility before trying.",
            },
            {
                "title": "A known health condition",
                "text": "Such as PCOS, endometriosis or thyroid problems.",
            },
        ],
        "process_steps": [
            {
                "title": "Consultation",
                "description": "We listen to your history, look at any past reports and explain "
                "which tests you need.",
                "duration": "About 1 hour",
            },
            {
                "title": "Tests for her",
                "description": "A blood test for egg reserve (AMH), hormone tests and a pelvic "
                "ultrasound scan, usually early in the cycle.",
                "duration": "Day 2–5 of the cycle",
            },
            {
                "title": "Tests for him",
                "description": "A semen analysis to check sperm count, movement and shape.",
                "duration": "One visit",
            },
            {
                "title": "Further checks, if needed",
                "description": "For example a test to check that the fallopian tubes are open.",
                "duration": "As advised",
            },
            {
                "title": "Results and your plan",
                "description": "Your doctor explains every result in plain words and talks you "
                "through the next steps.",
                "duration": "About 1–2 weeks overall",
            },
        ],
        "body": _body(
            "A fertility evaluation is the first step for many couples. It brings together a few "
            "simple tests for both partners, so that our doctors can understand what may be "
            "making it harder to conceive.",
            "For women, the tests look at your egg reserve, your hormones and the health of your "
            "uterus and ovaries. For men, a semen analysis checks the number, movement and shape "
            "of the sperm.",
            "Once your results are ready, your doctor explains them in plain words and talks you "
            "through your options. Often the answer is a simple change or a gentle first "
            "treatment; sometimes more support is needed. Either way, you leave with a clear "
            "picture and a plan you understand.",
        ),
    },
    {
        "slug": "counselling",
        "title": "Fertility Counselling",
        "short_description": "Private, caring support for you and your partner through every "
        "stage of fertility treatment.",
        "image": "seed-facility-room.jpg",
        "who_its_for": [
            {
                "title": "Starting treatment",
                "text": "Understanding what lies ahead and what to expect.",
            },
            {
                "title": "Making a difficult decision",
                "text": "Such as using donor eggs or sperm, or when to stop treatment.",
            },
            {
                "title": "Feeling anxious or low",
                "text": "When the wait and the uncertainty feel heavy.",
            },
            {
                "title": "Couples under strain",
                "text": "Space to talk together about how treatment is affecting you both.",
            },
        ],
        "process_steps": [
            {
                "title": "First conversation",
                "description": "A relaxed talk about what you would like help with.",
                "duration": "About 45 minutes",
            },
            {
                "title": "Sessions at your pace",
                "description": "Private one-to-one or couple sessions, as often as you need.",
                "duration": "As you need",
            },
            {
                "title": "Support throughout",
                "description": "We stay with you before, during and after treatment, whatever "
                "the outcome.",
                "duration": "Throughout treatment",
            },
        ],
        "body": _body(
            "Fertility treatment can bring hope, worry and difficult decisions, often all at "
            "once. Our counsellors are here to support you and your partner, whatever stage you "
            "are at.",
            "You can talk about how you are feeling, the choices in front of you, or the strain "
            "treatment can put on a relationship. Sessions are private and confidential, and "
            "nothing you share is passed on without your consent.",
            "Counselling is open to anyone being treated with us, whether you are just starting, "
            "between cycles or coming to terms with a result. You can come alone or together, as "
            "often as you need.",
        ),
    },
]
for _order, _treatment in enumerate(SEED_TREATMENTS, start=1):
    _treatment["order"] = _order
    _treatment["meta_title"] = f"{_treatment['title']} | Matsalya"
    _treatment["meta_description"] = _treatment["short_description"]

SEED_STORIES: list[dict[str, Any]] = [
    {
        "slug": "meera-and-arjun",
        "title": "Meera and Arjun's journey",
        "patient_names": "Meera & Arjun",
        "content": _body(
            "After three years of trying, Meera and Arjun came to Matsalya for IVF.",
            "They say clear explanations at each step helped them feel in control.",
        ),
        "treatment_slug": "ivf",
        "image": "seed-story-1.jpg",
        "is_featured": True,
    },
    {
        "slug": "a-second-chance-with-icsi",
        "title": "A second chance with ICSI",
        "patient_names": None,
        "content": _body(
            "This couple chose to stay anonymous. After an earlier IVF cycle elsewhere, they "
            "tried ICSI at Matsalya.",
        ),
        "treatment_slug": "icsi",
        "image": "seed-story-2.jpg",
        "is_featured": False,
    },
    {
        "slug": "priya-planning-ahead",
        "title": "Priya's decision to plan ahead",
        "patient_names": "Priya",
        "content": _body(
            "Priya froze her eggs at 32 so she could focus on her career and decide later.",
        ),
        "treatment_slug": "egg-freezing",
        "image": "seed-story-3.jpg",
        "is_featured": True,
    },
    {
        "slug": "after-three-years-of-waiting",
        "title": "After three years of waiting",
        "patient_names": None,
        "content": _body(
            "For three years, every month brought the same hope and the same disappointment. "
            "We had tried everything we were told to try, and we were starting to lose heart.",
            "At our first visit to Matsalya, our specialist sat with us for almost an hour. She "
            "explained our test results in plain words and gave us an honest picture of our "
            "chances. For the first time, we had a plan.",
            "The team stayed with us through every scan and every phone call. Today we are "
            "parents, and we still can't quite believe it. To anyone still waiting: please don't "
            "give up.",
        ),
        "treatment_slug": "ivf",
        "image": "seed-story-4.jpg",
        "is_featured": True,
    },
]

# days_ago is relative to when the seed runs
SEED_ENQUIRIES: list[dict[str, Any]] = [
    {
        "name": "Sample Patient One",
        "email": "patient.one@example.com",
        "phone": "+91 90000 00001",
        "message": "We would like to know more about IVF.",
        "status": "new",
        "treatment_slug": "ivf",
        "source_page": "treatments/ivf",
        "days_ago": 0,
    },
    {
        "name": "Sample Patient Two",
        "email": "patient.two@example.com",
        "phone": "+91 90000 00002",
        "preferred_language": "Hindi",
        "message": "Please call me back about IUI.",
        "status": "new",
        "treatment_slug": "iui",
        "source_page": "treatments/iui",
        "days_ago": 1,
    },
    {
        "name": "Sample Patient Three",
        "email": "patient.three@example.com",
        "phone": "+91 90000 00003",
        "message": "Looking for a second opinion on my reports.",
        "status": "contacted",
        "notes": "Called back; consultation booked for next week.",
        "source_page": "second-opinion",
        "days_ago": 4,
    },
    {
        "name": "Sample Patient Four",
        "email": "patient.four@example.com",
        "phone": "+91 90000 00004",
        "message": "Question about egg freezing.",
        "status": "closed",
        "notes": "Information shared by phone.",
        "treatment_slug": "egg-freezing",
        "source_page": "treatments/egg-freezing",
        "days_ago": 10,
    },
    {
        "name": "Spam Sender",
        "email": "spam.sender@example.com",
        "phone": "+91 90000 00005",
        "message": "Buy website traffic now.",
        "status": "spam",
        "source_page": "contact",
        "days_ago": 2,
    },
]

SEED_CONVERSION_EVENTS: list[dict[str, Any]] = [
    {"source_page": "home", "treatment_slug": None},
    {"source_page": "contact", "treatment_slug": None},
    {"source_page": "treatments/ivf", "treatment_slug": "ivf"},
    {"source_page": "treatments/ivf", "treatment_slug": "ivf"},
    {"source_page": "treatments/iui", "treatment_slug": "iui"},
    {"source_page": "success-stories", "treatment_slug": None},
]

SEED_SLUG_REDIRECTS: list[dict[str, str]] = [
    {"entity_type": "treatment", "old_slug": "in-vitro-fertilisation", "new_slug": "ivf"},
]

# Published sample reviews, shown on both the Homepage and the About page
SEED_REVIEWS: list[dict[str, Any]] = [
    {
        "name": "Anjali & Rohit Kapoor",
        "rating": 5,
        "body": "From the first call to our last scan, the team explained every step patiently. "
        "We never felt rushed.",
    },
    {
        "name": "Meera & Sameer Gupta",
        "rating": 5,
        "body": "The nurses remembered our names and our worries. Small things, but they made a "
        "hard time easier.",
    },
    {
        "name": "Pooja Sharma",
        "rating": 4,
        "body": "Clear explanations at every visit and honest answers. We always knew what came next.",
    },
    {"name": None, "rating": None, "body": "I came in nervous and left feeling informed."},
]

# Privacy policy version that seeded enquiries consented to (matches the PageVersion below)
CONSENT_POLICY_VERSION = 1


# ------------------------------------------------------------------------------
# Helpers
# ------------------------------------------------------------------------------
def seed_photo(filename: str) -> bytes:
    """The stock photo for a seed image (1200x800 JPEG)."""
    return (SEED_PHOTOS_DIR / filename).read_bytes()


async def _get_by(db: AsyncSession, model: type, **filters: Any) -> Any:
    """First live row matching filters (soft-deleted rows are ignored)."""
    stmt = select(model).filter_by(**filters)
    if hasattr(model, "deleted_at"):
        stmt = stmt.where(model.deleted_at.is_(None))
    return (await db.execute(stmt)).scalars().first()


# ------------------------------------------------------------------------------
# Seeders: each returns the number of rows it added
# ------------------------------------------------------------------------------
async def seed_media(db: AsyncSession) -> tuple[dict[str, Media], int]:
    """Uploads the seed photos through the media service (EXIF strip, validation, storage).

    Databases seeded before the photos existed still hold generated colour placeholders, and some
    hold a photo since replaced (its old alt text is the spec's "replaces"); both are swapped for
    the photo in place (same row, same storage key), so pages using them update.
    Images an admin has since edited keep their own alt text and are left alone.
    """
    images: dict[str, Media] = {}
    added = 0
    for spec in SEED_IMAGES:
        media = await _get_by(db, Media, filename=spec["filename"])
        if media is None:
            upload = UploadFile(
                file=io.BytesIO(seed_photo(spec["filename"])),
                filename=spec["filename"],
                headers=Headers({"content-type": "image/jpeg"}),
            )
            media = await media_service.create_media(db, upload, alt_text=spec["alt_text"])
            added += 1
        elif (media.alt_text or "").startswith(OLD_PLACEHOLDER_ALT) or media.alt_text == spec.get(
            "replaces"
        ):
            await _replace_placeholder(media, spec)
            added += 1
        images[spec["filename"]] = media
    return images, added


async def _replace_placeholder(media: Media, spec: dict[str, Any]) -> None:
    content, width, height = media_service.process_image(seed_photo(spec["filename"]), "image/jpeg")
    await media_service.upload_file_to_s3(content, media.key, "image/jpeg")
    media.alt_text = spec["alt_text"]
    media.size, media.width, media.height = len(content), width, height


async def seed_pages(db: AsyncSession, images: dict[str, Media]) -> int:
    now = datetime.now(UTC)
    added = 0
    for spec in SEED_PAGES:
        page = await _get_by(db, Page, slug=spec["slug"])
        if page is not None and spec.get("old_galleries"):
            await _clear_old_seed_gallery(db, page, spec["old_galleries"])
        if page is not None and spec["slug"] == "privacy-policy":
            # Before any upgrade below, so version 1 keeps the text visitors first agreed to
            added += await _seed_privacy_version(db, page)
        if page is not None and spec.get("old_bodies"):
            added += await _upgrade_old_seed_text(db, page, spec)
        if page is None:
            page = Page(
                slug=spec["slug"],
                title=spec["title"],
                body=spec["body"],
                is_medical=spec.get("is_medical", False),
                is_legal=spec.get("is_legal", False),
                meta_title=spec["meta_title"],
                meta_description=spec["meta_description"],
                status="published",
                published_at=now,
            )
            db.add(page)
            await db.flush()
            added += 1

            if spec["slug"] == "privacy-policy":
                added += await _seed_privacy_version(db, page)
        for order, filename in enumerate(spec.get("gallery", [])):
            caption = IMAGE_CAPTIONS.get(filename)
            added += await _seed_gallery_image(db, page, images[filename], order, caption)
    return added


async def _clear_old_seed_gallery(
    db: AsyncSession, page: Page, old_galleries: list[list[str]]
) -> None:
    """Removes the page's gallery if it is still exactly one an earlier seed created, so it is
    re-added in the current photos and order. A gallery an admin has changed is left alone."""
    gallery = MediaAttachment.entity_id == page.id, MediaAttachment.category == "gallery"
    filenames = await db.execute(
        select(Media.filename)
        .join(MediaAttachment, MediaAttachment.media_id == Media.id)
        .where(MediaAttachment.entity_type == "page", *gallery)
        .order_by(MediaAttachment.order)
    )
    if list(filenames.scalars()) in old_galleries:
        await db.execute(
            delete(MediaAttachment).where(MediaAttachment.entity_type == "page", *gallery)
        )
        await db.flush()


async def _upgrade_old_seed_text(db: AsyncSession, page: Page, spec: dict[str, Any]) -> int:
    """Swaps text an earlier seed wrote (one of the spec's "old_bodies") for the current text, so
    databases seeded before it get it too. A page an admin has edited, or has unpublished edits
    waiting on, is left alone. A legal page gets the next numbered version, as when an admin
    publishes, so the text visitors agreed to before is kept."""
    if page.pending_changes or page.body not in spec["old_bodies"]:
        return 0
    if page.is_legal:
        await _keep_current_version(db, page)
    page.title = spec["title"]
    page.body = spec["body"]
    page.meta_title = spec["meta_title"]
    page.meta_description = spec["meta_description"]
    if page.is_legal:
        await snapshot_legal_version(db, page)
    page.published_at = datetime.now(UTC)  # the "Updated" date on the page
    page.lock_version += 1  # an editor open on the old text must reload before saving
    return 1


async def _keep_current_version(db: AsyncSession, page: Page) -> None:
    """Saves the live text as its version if it was never saved (seeded legal pages weren't), so
    replacing it adds a new version instead of overwriting the only record of it."""
    await db.flush()  # the session doesn't autoflush: make earlier snapshots visible to the query
    if not await _get_by(db, PageVersion, page_id=page.id, version=page.version):
        db.add(PageVersion(page_id=page.id, version=page.version, title=page.title, body=page.body))
        await db.flush()


async def _seed_privacy_version(db: AsyncSession, page: Page) -> int:
    if await _get_by(db, PageVersion, page_id=page.id, version=CONSENT_POLICY_VERSION):
        return 0
    db.add(
        PageVersion(
            page_id=page.id, version=CONSENT_POLICY_VERSION, title=page.title, body=page.body
        )
    )
    return 1


async def _seed_gallery_image(
    db: AsyncSession, page: Page, media: Media, order: int, caption: str | None
) -> int:
    if await _get_by(db, MediaAttachment, entity_type="page", entity_id=page.id, media_id=media.id):
        return 0
    db.add(
        MediaAttachment(
            media_id=media.id,
            entity_type="page",
            entity_id=page.id,
            category="gallery",
            caption=caption,
            order=order,
        )
    )
    return 1


async def seed_treatments(db: AsyncSession, images: dict[str, Media]) -> int:
    now = datetime.now(UTC)
    added = 0
    for spec in SEED_TREATMENTS:
        if await _get_by(db, Treatment, slug=spec["slug"]):
            continue
        db.add(
            Treatment(
                slug=spec["slug"],
                title=spec["title"],
                short_description=spec["short_description"],
                category=SEED_TREATMENT_CATEGORIES.get(spec["slug"]),
                featured_media_id=images[spec["image"]].id,
                who_its_for=spec["who_its_for"],
                process_steps=spec["process_steps"],
                body=spec["body"],
                order=spec["order"],
                meta_title=spec["meta_title"],
                meta_description=spec["meta_description"],
                status="published",
                published_at=now,
            )
        )
        added += 1
    await db.flush()
    return added


async def seed_stories(db: AsyncSession, images: dict[str, Media]) -> int:
    now = datetime.now(UTC)
    added = 0
    for spec in SEED_STORIES:
        if await _get_by(db, SuccessStory, slug=spec["slug"]):
            continue
        treatment = await _get_by(db, Treatment, slug=spec["treatment_slug"])
        db.add(
            SuccessStory(
                slug=spec["slug"],
                title=spec["title"],
                patient_names=spec["patient_names"],
                content=spec["content"],
                treatment_id=treatment.id if treatment else None,
                featured_media_id=images[spec["image"]].id,
                consent_obtained=True,
                consent_date=(now - timedelta(days=30)).date(),
                consent_note="Sample data: written consent on file.",
                is_featured=spec["is_featured"],
                status="published",
                published_at=now,
            )
        )
        added += 1
    return added


async def seed_enquiries(db: AsyncSession) -> int:
    now = datetime.now(UTC)
    added = 0
    for spec in SEED_ENQUIRIES:
        if await _get_by(db, Enquiry, email=spec["email"]):
            continue
        created = now - timedelta(days=spec["days_ago"])
        treatment = None
        if spec.get("treatment_slug"):
            treatment = await _get_by(db, Treatment, slug=spec["treatment_slug"])
        db.add(
            Enquiry(
                name=spec["name"],
                email=spec["email"],
                phone=spec["phone"],
                preferred_language=spec.get("preferred_language", "English"),
                message=spec["message"],
                status=spec["status"],
                notes=spec.get("notes"),
                source_page=spec["source_page"],
                treatment_id=treatment.id if treatment else None,
                consent_given_at=created,
                consent_policy_version=CONSENT_POLICY_VERSION,
                notification_status="sent",
                notification_attempts=1,
                notified_at=created,
                auto_reply_sent_at=created,
                created_at=created,
                updated_at=created,
            )
        )
        added += 1
    return added


async def seed_conversion_events(db: AsyncSession) -> int:
    """Only seeds an empty table, since events have no natural key to match on."""
    existing = (await db.execute(select(func.count(ConversionEvent.id)))).scalar_one()
    if existing:
        return 0
    now = datetime.now(UTC)
    for hours_ago, spec in enumerate(SEED_CONVERSION_EVENTS):
        db.add(
            ConversionEvent(
                channel="phone_call",
                source_page=spec["source_page"],
                treatment_slug=spec["treatment_slug"],
                created_at=now - timedelta(hours=hours_ago * 5),
            )
        )
    return len(SEED_CONVERSION_EVENTS)


async def seed_slug_redirects(db: AsyncSession) -> int:
    added = 0
    for spec in SEED_SLUG_REDIRECTS:
        if await _get_by(
            db, SlugRedirect, entity_type=spec["entity_type"], old_slug=spec["old_slug"]
        ):
            continue
        db.add(SlugRedirect(**spec))
        added += 1
    return added


async def seed_reviews(db: AsyncSession) -> int:
    """Adds the sample reviews only to an empty table, so re-seeding never duplicates them."""
    if await db.scalar(select(func.count()).select_from(Review)):
        return 0
    now = datetime.now(UTC)
    for spec in SEED_REVIEWS:
        db.add(
            Review(
                **spec,
                status="published",
                on_homepage=True,
                on_about=True,
                consent_at=now,
                consent_version=REVIEW_CONSENT_VERSION,
                published_at=now,
            )
        )
    return len(SEED_REVIEWS)


async def seed_users(db: AsyncSession) -> int:
    """Seeds the default administrator account if not present."""
    default_email = "admin@matsalya.com"
    existing = (
        await db.execute(select(User).where(func.lower(User.email) == default_email))
    ).scalar_one_or_none()
    if existing:
        return 0

    admin = User(
        email=default_email,
        hashed_password=get_password_hash("AdminPassword123!"),
        full_name="Hospital Administrator",
        role="admin",
        is_active=True,
    )
    db.add(admin)
    return 1


async def run_seed(only: str = "all") -> dict[str, int]:
    """
    Seeds tables in dependency order and commits once at the end.
    Supports filtering by dataset via the `only` parameter:
    'all', 'admin'/'users', 'media', 'treatments', 'pages', 'stories', 'enquiries', 'events',
    'redirects', 'reviews'.
    """
    target = only.lower().strip()
    added: dict[str, int] = {}

    async with AsyncSessionLocal() as db:
        if target in ("admin", "users"):
            added["users"] = await seed_users(db)
            await db.commit()
            return added

        if target == "enquiries":
            added["enquiries"] = await seed_enquiries(db)
            await db.commit()
            return added

        if target == "events":
            added["conversion events"] = await seed_conversion_events(db)
            await db.commit()
            return added

        if target == "redirects":
            added["slug redirects"] = await seed_slug_redirects(db)
            await db.commit()
            return added

        if target == "reviews":
            added["reviews"] = await seed_reviews(db)
            await db.commit()
            return added

        # Tables requiring media assets:
        try:
            images, media_added = await seed_media(db)
        except HTTPException as exc:
            if target != "all":
                raise SystemExit(
                    f"Could not upload placeholder images: {exc.detail}\n"
                    "Object storage (MinIO) is required for this dataset. Start with `make docker-up`."
                ) from exc
            print(
                f"Notice: Object storage (MinIO) unavailable ({exc.detail}).\n"
                "Skipping media, treatments, pages, and stories. Start MinIO with `make docker-up`.\n"
            )
            images = {}
            media_added = 0

        if target in ("all", "users", "admin"):
            added["users"] = await seed_users(db)

        if images or target == "media":
            added["media (incl. placeholders swapped for photos)"] = media_added

        if images and target in ("all", "treatments"):
            added["treatments"] = await seed_treatments(db, images)

        if images and target in ("all", "pages"):
            added["pages (incl. privacy version + galleries)"] = await seed_pages(db, images)

        if images and target in ("all", "stories"):
            added["success stories"] = await seed_stories(db, images)

        if target in ("all", "enquiries"):
            added["enquiries"] = await seed_enquiries(db)

        if target in ("all", "events"):
            added["conversion events"] = await seed_conversion_events(db)

        if target in ("all", "redirects"):
            added["slug redirects"] = await seed_slug_redirects(db)

        if target == "all":
            added["reviews"] = await seed_reviews(db)

        await db.commit()

    return added
