import asyncio
import unittest
from unittest.mock import AsyncMock, patch

import translation_service


class TranslationServiceTests(unittest.TestCase):
    def test_only_six_turkic_languages_are_supported(self):
        self.assertEqual(
            translation_service.SUPPORTED_TRANSLATION_LANGS,
            {"az", "tr", "kk", "uz", "tk", "ky"},
        )
        self.assertNotIn(
            translation_service.normalize_translation_lang("en"),
            translation_service.SUPPORTED_TRANSLATION_LANGS,
        )
        self.assertEqual(
            set(translation_service.TRANSLATION_PROVIDER_CODES),
            translation_service.SUPPORTED_TRANSLATION_LANGS,
        )

    def test_long_text_is_split_at_safe_boundaries_and_reconstructed(self):
        text = "First sentence. " * 40

        chunks = translation_service._translation_chunks(text)

        self.assertIsNotNone(chunks)
        self.assertLessEqual(len(chunks), translation_service.MAX_TRANSLATION_CHUNK_COUNT)
        self.assertTrue(all(len(chunk) <= translation_service.MAX_TRANSLATION_CHUNK_LENGTH for chunk, _ in chunks))
        self.assertEqual("".join(chunk + separator for chunk, separator in chunks), text.strip())

    def test_maximum_text_uses_bounded_number_of_chunks(self):
        text = "x" * translation_service.MAX_TRANSLATION_TEXT_LENGTH
        chunks = translation_service._translation_chunks(text)

        self.assertIsNotNone(chunks)
        self.assertEqual(len(chunks), translation_service.MAX_TRANSLATION_CHUNK_COUNT)
        self.assertTrue(all(len(chunk) <= translation_service.MAX_TRANSLATION_CHUNK_LENGTH for chunk, _ in chunks))

    def test_text_over_total_bound_is_rejected(self):
        self.assertIsNone(
            translation_service._translation_chunks(
                "x" * (translation_service.MAX_TRANSLATION_TEXT_LENGTH + 1)
            )
        )

    def test_known_provider_error_strings_are_rejected(self):
        self.assertTrue(
            translation_service.is_translation_provider_error(
                "QUERY LENGTH LIMIT EXCEEDED. MAX ALLOWED QUERY: 500 CHARS"
            )
        )
        self.assertTrue(translation_service.is_translation_provider_error("Error: 429 Too Many Requests"))
        self.assertTrue(translation_service.is_translation_provider_error("RESOURCE_EXHAUSTED"))

    def test_partial_chunk_translation_is_never_returned(self):
        translate_chunk = AsyncMock(side_effect=["translated first chunk", None])
        with patch("translation_service._translate_chunk", translate_chunk):
            result = asyncio.run(
                translation_service.external_translate("first " * 80, "az", "tr")
            )

        self.assertIsNone(result)
        self.assertEqual(translate_chunk.await_count, 2)


if __name__ == "__main__":
    unittest.main()
