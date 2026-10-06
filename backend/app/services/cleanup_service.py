import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Dict, Optional
import httpx
from sqlalchemy import select, func, delete
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.article import Article
from app.models.media import Media

logger = logging.getLogger(__name__)


def delete_remote_supabase_storage_file(storage_path: str) -> bool:
    """Attempt to delete a file object from Supabase Storage bucket."""
    bucket = settings.SUPABASE_STORAGE_BUCKET or "news-media"
    supabase_url = settings.SUPABASE_URL.rstrip("/") if settings.SUPABASE_URL else None
    service_key = settings.SUPABASE_SERVICE_ROLE_KEY

    if not supabase_url or not service_key or "supabase" not in supabase_url:
        return False

    delete_endpoint = f"{supabase_url}/storage/v1/object/{bucket}/{storage_path}"
    headers = {
        "Authorization": f"Bearer {service_key}",
    }
    try:
        with httpx.Client(timeout=10.0) as client:
            res = client.delete(delete_endpoint, headers=headers)
            if res.status_code in (200, 204):
                logger.info(f"Deleted Supabase Storage object: {storage_path}")
                return True
            else:
                logger.debug(f"Supabase delete returned status {res.status_code} for {storage_path}")
    except Exception as exc:
        logger.warning(f"Failed to delete remote Supabase object '{storage_path}': {exc}")
    return False


def delete_local_storage_file(storage_path: str) -> bool:
    """Delete a file from the local static media directory."""
    try:
        local_dir = os.path.abspath(os.path.join(os.getcwd(), "static", "media"))
        target_filepath = os.path.join(local_dir, storage_path.replace("/", os.sep))
        if os.path.exists(target_filepath):
            os.remove(target_filepath)
            logger.info(f"Deleted local static file: {target_filepath}")
            return True
    except Exception as exc:
        logger.warning(f"Failed to delete local static file '{storage_path}': {exc}")
    return False


def cleanup_old_data(
    db: Session,
    retention_hours: int = 24,
    max_retained_articles: int = 150,
) -> Dict:
    """
    Automated Data Retention & Purge Policy:
    1. Removes articles older than retention_hours (default: 24h / 1 day), keeping featured/pinned launch articles intact.
    2. Removes media records and deletes underlying storage files (Supabase/local) older than retention_hours.
    3. Enforces a maximum total articles cap (default: 150) so database storage never expands indefinitely.
    """
    now = datetime.now(timezone.utc)
    cutoff_time = now - timedelta(hours=retention_hours)
    
    deleted_articles_count = 0
    deleted_media_count = 0

    try:
        # 1. Purge Old Articles (> 24 hours old, excluding featured/launch stories)
        old_articles = db.scalars(
            select(Article).where(
                Article.is_featured == False,
                Article.created_at < cutoff_time,
            )
        ).all()

        for art in old_articles:
            db.delete(art)
            deleted_articles_count += 1

        db.commit()

        # 2. Purge Old Media (> 24 hours old) & Clean storage binaries
        old_media_list = db.scalars(
            select(Media).where(Media.created_at < cutoff_time)
        ).all()

        for med in old_media_list:
            if med.storage_path:
                delete_remote_supabase_storage_file(med.storage_path)
                delete_local_storage_file(med.storage_path)
            db.delete(med)
            deleted_media_count += 1

        db.commit()

        # 3. Cap Total Articles in DB to max_retained_articles to guarantee lightweight DB
        total_articles = db.scalar(select(func.count(Article.id))) or 0
        excess = total_articles - max_retained_articles
        if excess > 0:
            overflow_articles = db.scalars(
                select(Article)
                .where(Article.is_featured == False)
                .order_by(Article.created_at.asc())
                .limit(excess)
            ).all()
            for art in overflow_articles:
                db.delete(art)
                deleted_articles_count += 1
            db.commit()

        logger.info(
            f"[Data Retention] Purged {deleted_articles_count} expired articles and "
            f"{deleted_media_count} media assets older than {retention_hours}h."
        )

        return {
            "status": "success",
            "deleted_articles_count": deleted_articles_count,
            "deleted_media_count": deleted_media_count,
            "retention_hours": retention_hours,
            "purged_at": now.isoformat(),
        }

    except Exception as exc:
        db.rollback()
        logger.error(f"[Data Retention] Cleanup failed: {exc}")
        return {"status": "error", "error": str(exc)}
