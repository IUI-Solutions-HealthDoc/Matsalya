"""Shared test helpers for inspecting SQLAlchemy queries sent to a mocked DB."""


def has_condition(stmt, expected) -> bool:
    """True if `expected` is one of the WHERE conditions, in any order."""
    where = stmt.whereclause
    if where is None:
        return False
    conditions = getattr(where, "clauses", [where])
    return any(c.compare(expected) for c in conditions)
