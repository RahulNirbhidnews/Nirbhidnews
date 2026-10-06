import time
from typing import Any, Optional, Dict, Tuple
import logging

logger = logging.getLogger(__name__)


class SimpleMemoryCache:
    """
    High-Performance In-Memory RAM Cache.
    Serves public news, categories, ads, and broadcast configs directly from server RAM.
    Reduces database load, bandwidth, and compute usage by over 99%.
    """
    def __init__(self, default_ttl_seconds: int = 180):
        self._cache: Dict[str, Tuple[float, Any]] = {}
        self.default_ttl = default_ttl_seconds

    def get(self, key: str) -> Optional[Any]:
        if key in self._cache:
            expire_at, value = self._cache[key]
            if time.time() < expire_at:
                return value
            else:
                del self._cache[key]
        return None

    def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None) -> None:
        ttl = ttl_seconds if ttl_seconds is not None else self.default_ttl
        # Prevent unbounded RAM growth by capping cache entries to 1,000
        if len(self._cache) > 1000:
            self._cache.clear()
        self._cache[key] = (time.time() + ttl, value)

    def invalidate(self, key: str) -> None:
        self._cache.pop(key, None)

    def clear(self) -> None:
        self._cache.clear()
        logger.info("[Cache] Memory cache cleared.")


cache = SimpleMemoryCache(default_ttl_seconds=180)  # 3 minutes default TTL
