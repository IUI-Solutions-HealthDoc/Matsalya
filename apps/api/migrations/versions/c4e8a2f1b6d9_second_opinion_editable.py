"""Second Opinion page: FAQs can be placed on it, and its steps are saved in page sections

faq_placements gets a page column ("faqs", "second-opinion" or "treatment"); a check rule makes
treatment_id set for treatment placements only. Starting content is added as drafts, so the live
page shows nothing new until an admin publishes it: 3 questions (only if the page has none) and
3 "How it works" steps (only if the page has none, saved as a pending edit on a live page).

Revision ID: c4e8a2f1b6d9
Revises: a1b2c3d4e5f6
Create Date: 2026-11-18 12:00:00.000000

"""

import json
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c4e8a2f1b6d9"
down_revision: str | Sequence[str] | None = "a1b2c3d4e5f6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

PAGE_RULE = (
    "page IN ('faqs', 'second-opinion', 'treatment') "
    "AND (page = 'treatment') = (treatment_id IS NOT NULL)"
)

QUESTIONS = [
    (
        "b3f1c2d4-5e6f-4a7b-8c9d-0e1f2a3b4c51",
        "Will my current clinic be told?",
        "No. We never contact your current clinic without your consent.",
    ),
    (
        "b3f1c2d4-5e6f-4a7b-8c9d-0e1f2a3b4c52",
        "Do I have to repeat all my tests?",
        "Usually not. We start with the reports you already have.",
    ),
    (
        "b3f1c2d4-5e6f-4a7b-8c9d-0e1f2a3b4c53",
        "Do I have to move my treatment to Matsalya?",
        "No. The review is yours to keep, whatever you decide.",
    ),
]

STEPS = {
    "steps": [
        {
            "title": "Send a request",
            "description": "Our team calls you to understand your history and tells you which "
            "reports to keep ready, such as past cycle sheets and recent hormone tests.",
        },
        {
            "title": "We review your records",
            "description": "Our doctors and embryologists go through your past cycles and reports.",
        },
        {
            "title": "One-to-one consultation",
            "description": "In person or by video: your options and a clear next step.",
        },
    ]
}

SECOND_OPINION = "slug = 'second-opinion' AND deleted_at IS NULL"


def upgrade() -> None:
    op.add_column("faq_placements", sa.Column("page", sa.String(length=20), nullable=True))
    op.execute(
        "UPDATE faq_placements "
        "SET page = CASE WHEN treatment_id IS NULL THEN 'faqs' ELSE 'treatment' END"
    )
    op.alter_column("faq_placements", "page", nullable=False)
    op.drop_index("uq_faq_placements_faqs_page", table_name="faq_placements")
    op.create_index(
        "uq_faq_placements_page",
        "faq_placements",
        ["faq_id", "page"],
        unique=True,
        postgresql_where=sa.text("treatment_id IS NULL"),
    )
    op.create_check_constraint("ck_faq_placements_page", "faq_placements", PAGE_RULE)

    # Starting questions, as drafts, only if the Second Opinion page has none yet
    no_questions_yet = "NOT EXISTS (SELECT 1 FROM faq_placements WHERE page = 'second-opinion')"
    for faq_id, question, answer in QUESTIONS:
        op.execute(
            sa.text(
                "INSERT INTO faqs (id, question, answer, category, status, created_at, updated_at) "
                "SELECT CAST(:id AS uuid), :question, :answer, 'second-opinion', 'draft', "
                f"now(), now() WHERE {no_questions_yet}"
            ).bindparams(id=faq_id, question=question, answer=answer)
        )
    for position, (faq_id, _, _) in enumerate(QUESTIONS):
        # Only for the questions just added above
        op.execute(
            sa.text(
                'INSERT INTO faq_placements (id, faq_id, page, "order") '
                "SELECT gen_random_uuid(), CAST(:id AS uuid), 'second-opinion', :position "
                "WHERE EXISTS (SELECT 1 FROM faqs WHERE id = CAST(:id AS uuid)) "
                "AND NOT EXISTS (SELECT 1 FROM faq_placements WHERE faq_id = CAST(:id AS uuid))"
            ).bindparams(id=faq_id, position=position)
        )

    # Starting steps, only if the page has none yet: a pending edit on a live page, so it
    # stays hidden until published; saved directly on a draft page (not public anyway)
    steps = json.dumps(STEPS)
    no_steps_yet = "sections IS NULL AND (pending_changes -> 'sections') IS NULL"
    op.execute(
        sa.text(
            "UPDATE pages SET pending_changes = COALESCE(pending_changes, '{}'::jsonb) "
            "|| jsonb_build_object('sections', CAST(:steps AS jsonb)) "
            f"WHERE {SECOND_OPINION} AND status = 'published' AND {no_steps_yet}"
        ).bindparams(steps=steps)
    )
    op.execute(
        sa.text(
            "UPDATE pages SET sections = CAST(:steps AS jsonb) "
            f"WHERE {SECOND_OPINION} AND status <> 'published' AND {no_steps_yet}"
        ).bindparams(steps=steps)
    )


def downgrade() -> None:
    # The old schema has no Second Opinion page: its questions and steps are removed (lossy)
    op.execute("DELETE FROM faq_placements WHERE page = 'second-opinion'")
    op.execute(
        "DELETE FROM faqs WHERE NOT EXISTS "
        "(SELECT 1 FROM faq_placements WHERE faq_placements.faq_id = faqs.id)"
    )
    op.execute(
        "UPDATE pages SET sections = NULL, "
        "pending_changes = NULLIF(pending_changes - 'sections', '{}'::jsonb) "
        f"WHERE {SECOND_OPINION}"
    )
    op.drop_constraint("ck_faq_placements_page", "faq_placements", type_="check")
    op.drop_index("uq_faq_placements_page", table_name="faq_placements")
    op.create_index(
        "uq_faq_placements_faqs_page",
        "faq_placements",
        ["faq_id"],
        unique=True,
        postgresql_where=sa.text("treatment_id IS NULL"),
    )
    op.drop_column("faq_placements", "page")
