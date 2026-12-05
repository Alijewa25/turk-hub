from io import BytesIO
import os
import logging
from typing import Optional
import warnings

from PIL import Image, UnidentifiedImageError

logger = logging.getLogger("turk_hub")

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BACKEND_DIR, "uploads")

CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "").strip()
CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "").strip()
MAX_IMAGE_PIXELS = 40_000_000
IMAGE_FORMATS = {
    ".jpg": ("JPEG", "image/jpeg"),
    ".jpeg": ("JPEG", "image/jpeg"),
    ".png": ("PNG", "image/png"),
    ".gif": ("GIF", "image/gif"),
    ".webp": ("WEBP", "image/webp"),
}


class InvalidImageContent(ValueError):
    pass


def verify_image_content(content: bytes, extension: str) -> str:
    expected = IMAGE_FORMATS.get(extension.lower())
    if expected is None:
        raise InvalidImageContent("Unsupported image extension")

    expected_format, media_type = expected
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(content)) as image:
                if image.format != expected_format:
                    raise InvalidImageContent("Image format does not match its extension")
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise InvalidImageContent("Image dimensions exceed the allowed limit")
                image.verify()
            with Image.open(BytesIO(content)) as image:
                image.load()
    except InvalidImageContent:
        raise
    except (
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
        SyntaxError,
        UnidentifiedImageError,
        ValueError,
    ) as exc:
        raise InvalidImageContent("Image content is invalid or incomplete") from exc

    return media_type


def ensure_upload_dir() -> None:
    """Create backend/uploads regardless of the process working directory."""
    os.makedirs(UPLOAD_DIR, exist_ok=True)


def is_cloudinary_configured() -> bool:
    return bool(CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET)


def upload_to_cloudinary(content: bytes, filename: str, folder: str = "turk_hub") -> Optional[str]:
    """Upload binary payload to Cloudinary and return secure URL; None on failure."""
    if not is_cloudinary_configured():
        return None
    try:
        import cloudinary
        import cloudinary.uploader

        cloudinary.config(
            cloud_name=CLOUDINARY_CLOUD_NAME,
            api_key=CLOUDINARY_API_KEY,
            api_secret=CLOUDINARY_API_SECRET,
            secure=True,
        )
        res = cloudinary.uploader.upload(
            content,
            folder=folder,
            resource_type="auto",
            public_id=os.path.splitext(filename)[0] if filename else None,
            use_filename=True,
            unique_filename=True,
        )
        secure_url = res.get("secure_url") or res.get("url")
        if secure_url:
            return str(secure_url)
    except Exception as exc:
        logger.warning("Cloudinary upload failed; falling back to local/base64 handling: %s", exc)
    return None
