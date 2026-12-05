from io import BytesIO
import unittest

from PIL import Image

from media_utils import InvalidImageContent, verify_image_content


class ImageContentValidationTests(unittest.TestCase):
    def image_bytes(self, image_format):
        output = BytesIO()
        Image.new("RGB", (4, 4), color="blue").save(output, format=image_format)
        return output.getvalue()

    def test_accepts_valid_image_with_matching_extension(self):
        content = self.image_bytes("PNG")

        self.assertEqual(verify_image_content(content, ".png"), "image/png")

    def test_rejects_non_image_and_mismatched_image_extension(self):
        with self.assertRaises(InvalidImageContent):
            verify_image_content(b"not an image", ".png")

        with self.assertRaises(InvalidImageContent):
            verify_image_content(self.image_bytes("JPEG"), ".png")


if __name__ == "__main__":
    unittest.main()
