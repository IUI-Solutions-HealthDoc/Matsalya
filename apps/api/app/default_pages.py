"""
The fixed pages every site needs, with their default content: About, Facility, Second Opinion,
Privacy Policy and Terms. Admins can edit and publish pages but not create them, so a migration
(`3a7cbdb93655_create_default_pages`) adds any of these a database is missing, published.
The sample-data seed (`app/seed.py`) uses the same text and adds sample photos.

Also the helpers that build TipTap documents (the JSON RichTextRenderer reads).
"""

from typing import Any


def paragraphs(*texts: str) -> dict[str, Any]:
    """A TipTap document with one paragraph per string."""
    return {
        "type": "doc",
        "content": [{"type": "paragraph", "content": [{"type": "text", "text": t}]} for t in texts],
    }


def h2(text: str) -> dict[str, Any]:
    """A Heading 2. On legal pages each one starts a numbered section."""
    return {"type": "heading", "attrs": {"level": 2}, "content": [{"type": "text", "text": text}]}


def ul(*items: str) -> dict[str, Any]:
    """A bullet list, one item per string."""
    return {
        "type": "bulletList",
        "content": [{"type": "listItem", "content": paragraphs(item)["content"]} for item in items],
    }


def link(text: str, href: str) -> dict[str, Any]:
    """A linked run of text, for p."""
    return {"type": "text", "text": text, "marks": [{"type": "link", "attrs": {"href": href}}]}


def p(*parts: str | dict[str, Any]) -> dict[str, Any]:
    """A paragraph mixing plain text (strings) and link runs."""
    runs = [{"type": "text", "text": part} if isinstance(part, str) else part for part in parts]
    return {"type": "paragraph", "content": runs}


def doc(*blocks: str | dict[str, Any]) -> dict[str, Any]:
    """A TipTap document from paragraphs (plain strings) and h2 / ul / p blocks."""
    return {
        "type": "doc",
        "content": [paragraphs(b)["content"][0] if isinstance(b, str) else b for b in blocks],
    }


# Placeholder contact details (fictional) until an admin edits the pages
CONTACT_PHONE = ("+91 98765 43210", "tel:+919876543210")
CONTACT_EMAIL = ("care@matsalyaivf.com", "mailto:care@matsalyaivf.com")

# The Privacy Policy's first version; consents saved from the forms point to the version agreed to
FIRST_PRIVACY_VERSION = 1

DEFAULT_PAGES: list[dict[str, Any]] = [
    {
        "slug": "about",
        "title": "About Matsalya",
        "body": paragraphs(
            "Matsalya is a fertility centre that supports couples and individuals through "
            "every step of their treatment journey.",
            "Our team explains each option clearly so you can make informed decisions.",
        ),
        "meta_title": "About Matsalya IVF Centre",
        "meta_description": "Learn about Matsalya, our team and our approach to fertility care.",
    },
    {
        "slug": "facility",
        "title": "Our facility",
        "body": paragraphs(
            "An in-house embryology laboratory, private consultation rooms and a comfortable "
            "recovery area, all under one roof.",
        ),
        "meta_title": "Facility Tour | Matsalya",
        "meta_description": "See the embryology lab and consultation rooms at Matsalya.",
    },
    {
        "slug": "second-opinion",
        "title": "Get a Second Opinion",
        "body": paragraphs(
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
        "body": doc(
            ul(
                "We ask only for your name, phone number and email.",
                "Please do not share medical history in the form.",
                "We use your details only to contact you about your request.",
                "We never sell your information.",
            ),
            h2("What we collect"),
            "When you use Book Your Consultation we collect your name, phone number and email "
            "address. You may also give a preferred language and a short message. We also note "
            "which page you used the form on.",
            "We do not ask for medical history, reports or any files through this website.",
            h2("Please do not share medical history"),
            "The message box is for short notes only, such as a good time to call. Please do "
            "not write medical history, test results or treatment details in the form. We will "
            "talk about those privately when we call you.",
            h2("How we use it"),
            ul(
                "To email you a confirmation that your request has reached us",
                "To call you and arrange a consultation",
                "To understand which pages help people reach us, in aggregate",
            ),
            "We do not use your details for anything else, and we never sell them.",
            h2("Who can see it"),
            "Your request is visible only to our authorised team members who handle enquiries. "
            "Our website and email providers process it on our behalf and are bound to keep it "
            "confidential.",
            h2("How long we keep it"),
            "We keep your request only for as long as it is needed to respond to you. After that "
            "it is anonymised, so it can no longer be linked to you.",
            h2("Cookies and analytics"),
            "We use a small number of cookies to keep the site working and to count visits and "
            "phone-button taps. These do not identify you personally.",
            h2("Your choices"),
            p(
                "You can ask us at any time to see, correct or delete the details you gave us. "
                "Call us or write to ",
                link(*CONTACT_EMAIL),
                " and we will help.",
            ),
            h2("Contact us"),
            p(
                "If you have a question about this policy, call ",
                link(*CONTACT_PHONE),
                " during OPD hours, Monday to Saturday, 9 am to 6 pm.",
            ),
        ),
        "is_legal": True,
        "meta_title": "Privacy Policy | Matsalya",
        "meta_description": "How we handle the details you share with us, in plain words.",
    },
    {
        "slug": "terms",
        "title": "Terms of Service",
        "body": doc(
            h2("About this website"),
            "This website gives general information about Matsalya IVF Hospital and its "
            "services. It does not replace a consultation with a qualified medical professional.",
            h2("No promised results"),
            "Treatment outcomes vary from person to person. Nothing on this website is a promise "
            "of a particular result, and information here is not personal medical advice.",
            h2("Requests, not bookings"),
            "Submitting Book Your Consultation sends us a request. A consultation is confirmed "
            "only after our team has called you and agreed a time with you.",
            h2("Stories shared with consent"),
            "Patient stories are shared with the written consent of the people involved. If a "
            "family wishes to withdraw their story, they can call us and we will remove it.",
            h2("Using this website"),
            ul(
                "Please give accurate details when you contact us",
                "Please do not misuse the site or try to disrupt it",
                "Content on this site belongs to Matsalya and may not be copied for commercial use",
            ),
            h2("Links to other sites"),
            "We may link to other websites for your convenience. We are not responsible for "
            "their content or their privacy practices.",
            h2("Changes to these terms"),
            "We may update these terms from time to time. The date at the top of this page shows "
            "when they were last changed.",
            h2("Contact us"),
            p(
                "Questions about these terms? Call ",
                link(*CONTACT_PHONE),
                " or write to ",
                link(*CONTACT_EMAIL),
                ".",
            ),
        ),
        "is_legal": True,
        "meta_title": "Terms of Service | Matsalya",
        "meta_description": "The simple ground rules for using this website.",
    },
]
