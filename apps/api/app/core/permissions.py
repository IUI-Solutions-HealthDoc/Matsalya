"""Who can do what in the admin panel.

Each admin route asks for one permission key; a role is just the set of keys it holds.
Access is changed here, in code. (Custom roles, built in the admin panel, would later
replace this mapping with a database table; the routes would stay as they are.)
"""

CONTENT = "content.manage"  # treatments, stories, blog, pages, FAQs, stats
REVIEWS = "reviews.manage"
MEDIA = "media.manage"  # includes deleting files that nothing uses
ENQUIRIES = "enquiries.handle"  # list, open, update status and notes
ENQUIRIES_ERASE = "enquiries.erase"  # remove a patient's details for good
SETTINGS = "settings.manage"
USERS = "users.manage"

ALL = frozenset({CONTENT, REVIEWS, MEDIA, ENQUIRIES, ENQUIRIES_ERASE, SETTINGS, USERS})

ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    "admin": ALL,
    "editor": frozenset({CONTENT, REVIEWS, MEDIA}),
    "enquiry_handler": frozenset({ENQUIRIES}),
}


def permissions_for(role: str | None) -> frozenset[str]:
    """An unknown role holds no keys, so a typo never grants access."""
    return ROLE_PERMISSIONS.get(role or "", frozenset())
