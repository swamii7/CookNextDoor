"""Verify the security-updated image dependency and its PDF consumers."""

import io
import unittest

import pymupdf
from PIL import Image, __version__ as pillow_version
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


class PythonDependencySmokeTest(unittest.TestCase):
    def test_pillow_security_floor(self):
        self.assertGreaterEqual(tuple(map(int, pillow_version.split("."))), (13, 0, 0))

    def test_image_codecs(self):
        for image_format in ("PNG", "JPEG", "WEBP", "TIFF"):
            with self.subTest(image_format=image_format):
                output = io.BytesIO()
                Image.new("RGB", (16, 16), "green").save(output, image_format)
                output.seek(0)
                with Image.open(output) as image:
                    image.load()
                    self.assertEqual(image.size, (16, 16))

    def test_pdf_consumers(self):
        output = io.BytesIO()
        pdf = canvas.Canvas(output)
        pdf.drawImage(ImageReader(Image.new("RGB", (16, 16), "green")), 0, 0)
        pdf.showPage()
        pdf.save()
        with pymupdf.open(stream=output.getvalue(), filetype="pdf") as document:
            self.assertEqual(len(document), 1)
            self.assertGreater(document[0].get_pixmap().width, 0)


if __name__ == "__main__":
    unittest.main()
