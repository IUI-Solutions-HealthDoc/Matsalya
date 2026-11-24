"""faq pages: tidy placements for one list per page

1. FAQs stop pointing at deleted treatments (a deleted treatment now leaves its FAQs; earlier
   deletes left them stuck: they could not be edited).
2. An FAQ left on no page moves to the FAQs page as a draft, so the admin still finds it.
3. Treatment and Second Opinion pages become one list: their FAQs are numbered 0, 1, 2, ... in
   the order visitors see today (category, then order). Only the FAQs page keeps per-topic order.

Revision ID: a8c4e2d9f1b6
Revises: f3a9d2c7b1e4
Create Date: 2026-11-24 12:00:00.000000

"""

from collections.abc import Sequence

from alembic import op

revision: str = "a8c4e2d9f1b6"
down_revision: str | Sequence[str] | None = "f3a9d2c7b1e4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

ON_NO_PAGE = (
    "f.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM faq_placements p WHERE p.faq_id = f.id)"
)


def upgrade() -> None:
    op.execute(
        """
        DELETE FROM faq_placements fp USING treatments t
        WHERE fp.treatment_id = t.id AND t.deleted_at IS NOT NULL
        """
    )
    op.execute(f"UPDATE faqs f SET status = 'draft' WHERE {ON_NO_PAGE}")
    op.execute(
        f"""
        INSERT INTO faq_placements (id, faq_id, page, "order")
        SELECT gen_random_uuid(), o.id, 'faqs', start.n + o.n - 1
        FROM (SELECT f.id, row_number() OVER (ORDER BY f.created_at) AS n
              FROM faqs f WHERE {ON_NO_PAGE}) o,
             (SELECT coalesce(max("order") + 1, 0) AS n
              FROM faq_placements WHERE page = 'faqs') start
        """
    )
    op.execute(
        """
        UPDATE faq_placements p SET "order" = r.n
        FROM (SELECT p2.id,
                     row_number() OVER (PARTITION BY p2.page, p2.treatment_id
                                        ORDER BY f.category, p2."order", f.created_at) - 1 AS n
              FROM faq_placements p2 JOIN faqs f ON f.id = p2.faq_id
              WHERE p2.page <> 'faqs') r
        WHERE p.id = r.id
        """
    )


def downgrade() -> None:
    # A data tidy-up: the old per-category numbers and the stuck links are not worth restoring
    pass
