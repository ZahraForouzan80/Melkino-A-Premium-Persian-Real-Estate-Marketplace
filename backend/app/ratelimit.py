"""In-memory sliding-window rate limiter (per client IP, per process).

Good enough for a single-process local service and for keeping a public demo
from being abused. A multi-process deployment should back this with Redis; the
interface is deliberately tiny so it can be swapped.
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque


class SlidingWindowLimiter:
    def __init__(self, limit: int, window_seconds: int) -> None:
        self.limit = max(1, limit)
        self.window_seconds = max(1, window_seconds)
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> tuple[bool, int]:
        """Return ``(allowed, retry_after_seconds)``."""
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            cutoff = now - self.window_seconds
            while hits and hits[0] <= cutoff:
                hits.popleft()
            if len(hits) >= self.limit:
                retry_after = int(self.window_seconds - (now - hits[0])) + 1
                return False, max(1, retry_after)
            hits.append(now)
            # opportunistic cleanup of idle buckets
            if len(self._hits) > 5000:
                for stale in [k for k, v in self._hits.items() if not v or v[-1] <= cutoff][:1000]:
                    self._hits.pop(stale, None)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()