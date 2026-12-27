import asyncio
import unittest
from unittest.mock import AsyncMock, Mock, patch

from pydantic import ValidationError

from backend import tmdb, watchmode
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

    def test_sources_request_uses_configured_region(self):
        client = Mock()
        response = Mock()
        response.raise_for_status = Mock()
        response.json.return_value = []
        client.get = AsyncMock(return_value=response)

        with (
            patch.object(watchmode, "WATCHMODE_BASE", "https://api.watchmode.com/v1"),
            patch.object(watchmode, "WATCHMODE_API_KEY", "test-key"),
            patch.object(watchmode, "WATCHMODE_REGION", "CA"),
        ):
            asyncio.run(watchmode._fetch_sources_raw(client, 123))

        client.get.assert_awaited_once_with(
            "https://api.watchmode.com/v1/title/123/sources/",
            params={"apiKey": "test-key", "regions": "CA"},
        )

    def test_normalize_keeps_sources_for_configured_region(self):
        with patch.object(watchmode, "WATCHMODE_REGION", "CA"):
            providers = _normalize([
                {
                    "type": "sub",
                    "name": "US Provider",
                    "region": "US",
                    "web_url": "https://us.example/watch",
                },
                {
                    "type": "sub",
                    "name": "CA Provider",
                    "region": "CA",
                    "web_url": "https://ca.example/watch",
                },
            ])

        self.assertEqual([row["provider"] for row in providers["Stream"]], ["CA Provider"])


class TmdbCastTests(unittest.TestCase):
    def test_cast_keeps_actor_names_and_profile_image_urls(self):
        client = Mock()
        search_response = Mock()
        search_response.raise_for_status = Mock()
        search_response.json.return_value = {"results": [{"id": 42}]}
        details_response = Mock()
        details_response.raise_for_status = Mock()
        details_response.json.return_value = {
            "credits": {
                "cast": [
                    {"name": "Actor One", "profile_path": "/actor-one.jpg"},
                    {"name": "Actor Two", "profile_path": None},
                ]
            },
            "videos": {"results": []},
        }
        client.get = AsyncMock(side_effect=[search_response, details_response])

        with (
            patch.object(tmdb, "get_client", return_value=client),
            patch.object(tmdb, "TMDB_API_KEY", "test-key"),
            patch.object(tmdb, "TMDB_BASE", "https://api.example"),
            patch.object(tmdb, "IMG_BASE", "https://image.example/t/p"),
            patch.object(tmdb, "TMDB_ACTRESS_BASE", "https://image.example/t/p/w185"),
        ):
            result, _ = asyncio.run(tmdb._fetch_from_tmdb("A Movie"))

        self.assertEqual(
            result["cast"],
            [
                {
                    "name": "Actor One",
                    "profile_url": "https://image.example/t/p/w185/actor-one.jpg",
                },
                {"name": "Actor Two", "profile_url": None},
            ],
        )


if __name__ == "__main__":
    unittest.main()
