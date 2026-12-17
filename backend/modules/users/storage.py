from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".webm"}
MAX_IMAGE_SIZE = 10 * 1024 * 1024
CONTENT_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".webm": "video/webm",
}
TOOL_IMAGE_DIR = Path(__file__).resolve().parents[2] / "storage" / "tools" / "images"


def _validate_signature(extension: str, content: bytes) -> None:
    valid = {
        ".jpg": content.startswith(b"\xff\xd8\xff"),
        ".jpeg": content.startswith(b"\xff\xd8\xff"),
        ".png": content.startswith(b"\x89PNG\r\n\x1a\n"),
        ".webp": len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP",
        ".gif": content.startswith((b"GIF87a", b"GIF89a")),
        ".webm": content.startswith(b"\x1a\x45\xdf\xa3"),
    }
    if not valid.get(extension, False):
        raise HTTPException(status_code=400, detail="File content does not match its media type")


async def upload_tool_image(file: UploadFile) -> str:
    extension = (file.filename or "").rsplit(".", 1)
    extension = f".{extension[-1].lower()}" if len(extension) == 2 else ""
    if extension not in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=415, detail="Unsupported tool image type")

    content = await file.read(MAX_IMAGE_SIZE + 1)
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    if len(content) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=413, detail="Uploaded image exceeds the size limit")
    _validate_signature(extension, content)

    TOOL_IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    try:
        (TOOL_IMAGE_DIR / filename).write_bytes(content)
    except OSError as exc:
        raise HTTPException(status_code=500, detail="Could not store tool image locally") from exc
    return f"/api/tools/media/{filename}"


def download_tool_image(filename: str) -> tuple[bytes, str]:
    if not filename or filename in {".", ".."} or "/" in filename or "\\" in filename:
        raise HTTPException(status_code=404, detail="Tool image not found")
    path = TOOL_IMAGE_DIR / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Tool image not found")
    extension = path.suffix.lower()
    if extension not in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=404, detail="Tool image not found")
    return path.read_bytes(), CONTENT_TYPES[extension]


def delete_tool_image(image_url: str | None) -> None:
    if not image_url or not image_url.startswith("/api/tools/media/"):
        return
    filename = image_url.removeprefix("/api/tools/media/")
    if "/" in filename or "\\" in filename:
        return
    path = TOOL_IMAGE_DIR / filename
    if path.is_file():
        path.unlink()
