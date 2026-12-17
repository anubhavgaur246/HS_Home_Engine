import asyncio
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException, UploadFile

from modules.users.storage import download_tool_image, upload_tool_image


class ToolImageStorageTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.dir_patch = patch("modules.users.storage.TOOL_IMAGE_DIR", Path(self.temp_dir.name))
        self.dir_patch.start()
        self.addCleanup(self.dir_patch.stop)
        self.addCleanup(self.temp_dir.cleanup)

    def test_gif_upload_is_stored_and_served_as_gif(self):
        content = b"GIF89a" + b"\x00" * 32
        upload = UploadFile(filename="demo.gif", file=io.BytesIO(content))

        media_url = asyncio.run(upload_tool_image(upload))
        filename = media_url.removeprefix("/api/tools/media/")
        stored_content, content_type = download_tool_image(filename)

        self.assertEqual(stored_content, content)
        self.assertEqual(content_type, "image/gif")

    def test_webm_upload_is_stored_and_served_as_webm(self):
        content = b"\x1a\x45\xdf\xa3" + b"\x00" * 32
        upload = UploadFile(filename="demo.webm", file=io.BytesIO(content))

        media_url = asyncio.run(upload_tool_image(upload))
        filename = media_url.removeprefix("/api/tools/media/")
        stored_content, content_type = download_tool_image(filename)

        self.assertEqual(stored_content, content)
        self.assertEqual(content_type, "video/webm")

    def test_gif_upload_rejects_invalid_signature(self):
        upload = UploadFile(filename="demo.gif", file=io.BytesIO(b"not a gif"))

        with self.assertRaises(HTTPException) as raised:
            asyncio.run(upload_tool_image(upload))

        self.assertEqual(raised.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
