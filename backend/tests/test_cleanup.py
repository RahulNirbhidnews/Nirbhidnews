import uuid
from datetime import datetime, timedelta, timezone
import pytest
from sqlalchemy.orm import Session

from app.models.article import Article
from app.models.category import Category
from app.models.media import Media
from app.services.cleanup_service import cleanup_old_data


def test_cleanup_old_data_deletes_expired_articles(db_session: Session):
    cat = Category(name="Test Cat", slug="test-cat", description="desc", is_active=True)
    db_session.add(cat)
    db_session.commit()

    now = datetime.now(timezone.utc)
    old_time = now - timedelta(hours=30)
    recent_time = now - timedelta(hours=2)

    # 1 old article
    old_art = Article(
        id=uuid.uuid4(),
        title="Old Article",
        slug="old-art",
        content="Old content",
        category_id=cat.id,
        status="published",
        is_featured=False,
        created_at=old_time,
        published_at=old_time,
    )
    # 1 recent article
    recent_art = Article(
        id=uuid.uuid4(),
        title="Recent Article",
        slug="recent-art",
        content="Recent content",
        category_id=cat.id,
        status="published",
        is_featured=False,
        created_at=recent_time,
        published_at=recent_time,
    )
    # 1 old featured article (should be preserved)
    featured_art = Article(
        id=uuid.uuid4(),
        title="Featured Article",
        slug="featured-art",
        content="Featured content",
        category_id=cat.id,
        status="published",
        is_featured=True,
        created_at=old_time,
        published_at=old_time,
    )

    db_session.add_all([old_art, recent_art, featured_art])
    db_session.commit()

    # Run cleanup with 24 hours retention
    res = cleanup_old_data(db_session, retention_hours=24, max_retained_articles=100)

    assert res["status"] == "success"
    assert res["deleted_articles_count"] == 1

    remaining_titles = [a.title for a in db_session.query(Article).all()]
    assert "Old Article" not in remaining_titles
    assert "Recent Article" in remaining_titles
    assert "Featured Article" in remaining_titles
