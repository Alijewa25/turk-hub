import unittest

from fastapi import HTTPException

from auth_rate_limit import LoginRateLimiter
from routers.posts import router as posts_router
from schemas import PublicUserInfo


class LoginRateLimiterTests(unittest.TestCase):
    def test_blocks_repeated_identity_attempts_and_expires_window(self):
        now = [100.0]
        limiter = LoginRateLimiter(
            window_seconds=60,
            identity_limit=2,
            ip_limit=10,
            clock=lambda: now[0],
        )

        for _ in range(2):
            limiter.consume("192.0.2.1", "member@example.test")

        with self.assertRaises(HTTPException) as raised:
            limiter.consume("192.0.2.1", "MEMBER@example.test")
        self.assertEqual(raised.exception.status_code, 429)
        self.assertEqual(raised.exception.headers["Retry-After"], "60")

        now[0] += 61
        limiter.consume("192.0.2.1", "member@example.test")

    def test_public_user_schema_discards_private_fields(self):
        public_user = PublicUserInfo.model_validate({
            "id": 7,
            "full_name": "Example User",
            "email": "private@example.test",
            "is_admin": True,
            "password_hash": "not-returned",
        })

        self.assertNotIn("email", public_user.model_dump())
        self.assertNotIn("is_admin", public_user.model_dump())
        self.assertNotIn("password_hash", public_user.model_dump())

    def test_my_posts_routes_precede_user_id_routes(self):
        paths = [route.path for route in posts_router.routes]

        self.assertLess(paths.index("/api/users/me/posts"), paths.index("/api/users/{user_id}/posts"))
        self.assertLess(paths.index("/users/me/posts"), paths.index("/users/{user_id}/posts"))


if __name__ == "__main__":
    unittest.main()
