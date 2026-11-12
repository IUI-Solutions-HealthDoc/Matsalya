import importlib.util
from pathlib import Path
from types import ModuleType
from unittest.mock import MagicMock

from alembic.config import Config
from alembic.script import ScriptDirectory

from app.models.page import Page
from app.models.success_story import SuccessStory

API_DIR = Path(__file__).resolve().parents[1]
MIGRATION = (
    API_DIR / "migrations/versions/00caa9b88dbf_page_and_story_slug_unique_when_not_deleted.py"
)


def _load_migration() -> ModuleType:
    spec = importlib.util.spec_from_file_location("slug_migration", MIGRATION)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.op = MagicMock()
    return module


def test_slug_migration_creates_the_indexes_defined_on_the_models():
    migration = _load_migration()
    migration.upgrade()

    created = {call.args[0]: call for call in migration.op.create_index.call_args_list}
    for model in (Page, SuccessStory):
        (index,) = [ix for ix in model.__table__.indexes if ix.name.endswith("_slug_active")]
        call = created[index.name]
        assert call.args[1:] == (model.__tablename__, ["slug"])
        assert call.kwargs["unique"] is True
        assert str(call.kwargs["postgresql_where"]) == str(
            index.dialect_options["postgresql"]["where"]
        )


def test_slug_migration_downgrade_drops_both_indexes():
    migration = _load_migration()
    migration.downgrade()

    dropped = {call.args[0] for call in migration.op.drop_index.call_args_list}
    assert dropped == {"uq_pages_slug_active", "uq_success_stories_slug_active"}


def test_migrations_have_a_single_head():
    config = Config(str(API_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(API_DIR / "migrations"))

    assert len(ScriptDirectory.from_config(config).get_heads()) == 1
