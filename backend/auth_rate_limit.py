import hashlib
from collections import OrderedDict, deque
from math import ceil
from threading import Lock
from time import monotonic
from typing import Callable, Deque

from fastapi import HTTPException, status


class LoginRateLimiter:
    MAX_TRACKED_KEYS = 10_000

    def __init__(
        self,
        window_seconds: int = 60,
        identity_limit: int = 5,
        ip_limit: int = 30,
        clock: Callable[[], float] = monotonic,
    ) -> None:
        self.window_seconds = window_seconds
        self.identity_limit = identity_limit
        self.ip_limit = ip_limit
        self._clock = clock
        self._attempts: OrderedDict[str, Deque[float]] = OrderedDict()
        self._lock = Lock()
        self._operations = 0

    def _keys(self, ip_address: str, identity: str) -> tuple[tuple[str, int], ...]:
        normalized_identity = identity.strip().lstrip("@").casefold()
        identity_hash = hashlib.sha256(normalized_identity.encode("utf-8")).hexdigest()
        return (
            (f"ip:{ip_address}", self.ip_limit),
            (f"identity:{ip_address}:{identity_hash}", self.identity_limit),
        )

    def _active_attempts(self, key: str, now: float) -> Deque[float]:
        attempts = self._attempts.get(key)
        if attempts is None:
            return deque()
        cutoff = now - self.window_seconds
        while attempts and attempts[0] <= cutoff:
            attempts.popleft()
        if not attempts:
            self._attempts.pop(key, None)
            return deque()
        self._attempts.move_to_end(key)
        return attempts

    def _cleanup(self, now: float) -> None:
        self._operations += 1
        if self._operations % 256:
            return
        for key in list(self._attempts):
            self._active_attempts(key, now)

    def consume(self, ip_address: str, identity: str) -> None:
        now = self._clock()
        retry_after = 0.0
        with self._lock:
            keys = self._keys(ip_address, identity)
            for key, limit in keys:
                attempts = self._active_attempts(key, now)
                if len(attempts) >= limit:
                    retry_after = max(
                        retry_after,
                        attempts[0] + self.window_seconds - now,
                    )
            if retry_after <= 0:
                for key, _ in keys:
                    attempts = self._active_attempts(key, now)
                    attempts.append(now)
                    self._attempts[key] = attempts
                    self._attempts.move_to_end(key)
            self._cleanup(now)
            while len(self._attempts) > self.MAX_TRACKED_KEYS:
                self._attempts.popitem(last=False)

        if retry_after > 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Çox sayda giriş cəhdi. Bir az sonra yenidən cəhd edin.",
                headers={"Retry-After": str(max(1, ceil(retry_after)))},
            )


LOGIN_RATE_LIMITER = LoginRateLimiter()
