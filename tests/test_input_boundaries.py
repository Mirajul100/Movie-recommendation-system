import asyncio
import unittest

from pydantic import ValidationError

from backend.cache import TTLCache
from backend.schemas import UserCreate, UserLogin
from backend.watchmode import _normalize


class CacheRetryTests(unittest.TestCase):
    def test_failed_factory_releases_key_lock_for_retry(self):
        async def exercise():
            cache = TTLCache()

            async def fail():
                raise RuntimeError("temporary failure")

            with self.assertRaises(RuntimeError):
                await cache.get_or_set("key", fail)
            self.assertNotIn("key", cache._locks)

            async def fail_with_ttl():
                raise RuntimeError("temporary failure")

            with self.assertRaises(RuntimeError):
                await cache.get_or_set_variable_ttl("variable", fail_with_ttl)
            self.assertNotIn("variable", cache._locks)

            async def recover():
                return "ready"

            self.assertEqual(await cache.get_or_set("key", recover), "ready")
            self.assertNotIn("key", cache._locks)

        asyncio.run(exercise())


class PasswordBoundaryTests(unittest.TestCase):
    def test_password_limit_is_measured_in_utf8_bytes(self):
        UserCreate(username="viewer", email="viewer@example.com", password="a" * 72)
        with self.assertRaises(ValidationError):
            UserCreate(username="viewer", email="viewer@example.com", password="a" * 73)
        with self.assertRaises(ValidationError):
            UserLogin(username="viewer", password="😀" * 19)


class WatchmodeUrlTests(unittest.TestCase):
    def test_only_absolute_https_provider_urls_are_returned(self):
        providers = _normalize([
            {"type": "sub", "name": "Good", "web_url": "https://example.com/watch"},
            {"type": "sub", "name": "Script", "web_url": "javascript:alert(1)"},
            {"type": "sub", "name": "Relative", "web_url": "/watch"},
            {"type": "sub", "name": "Credentials", "web_url": "https://user:pass@example.com/"},
        ])

        self.assertEqual(
            providers["Stream"],
            [
                {
                    "provider": "Good",
                    "url": "https://example.com/watch",
                    "price": None,
                    "format": None,
                }
            ],
        )


if __name__ == "__main__":
    unittest.main()
