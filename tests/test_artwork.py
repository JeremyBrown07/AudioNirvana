from io import BytesIO
import logging
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image, ImageCms
from mutagen.flac import FLAC, Picture
from mutagen.mp4 import MP4, MP4Cover

from audionirvana.artwork import process_artwork
from audionirvana import config, metadata, settings_ui
from audionirvana.converter import BatchContext


def encode(mode="RGB", size=(100, 80), fmt="PNG", **options):
    image = Image.new(mode, size)
    output = BytesIO()
    image.save(output, format=fmt, **options)
    return output.getvalue()


class ArtworkTests(unittest.TestCase):
    def test_small_and_exact_limit_jpeg_unchanged(self):
        for size in ((100, 80), (1200, 700), (700, 1200)):
            with self.subTest(size=size):
                original = encode(size=size, fmt="JPEG")
                data, mime = process_artwork(original)
                self.assertEqual(data, original)
                self.assertEqual(mime, "image/jpeg")

    def test_resize_longest_side_and_custom_limit(self):
        for size, limit, expected in (
            ((2800, 2100), 1400, (1400, 1050)),
            ((2100, 2800), 1400, (1050, 1400)),
            ((1600, 800), 600, (600, 300)),
            ((10, 3000), 1, (1, 1)),
        ):
            with self.subTest(size=size, limit=limit):
                data, mime = process_artwork(encode(size=size, fmt="JPEG"), limit)
                with Image.open(BytesIO(data)) as image:
                    self.assertEqual(image.size, expected)
                    self.assertEqual(image.mode, "RGB")
                    self.assertTrue(image.info["icc_profile"])
                    self.assertEqual(image.quantization[0][0], 3)  # JPEG quality 90
                    self.assertTrue(image.info.get("progressive"))
                self.assertEqual(mime, "image/jpeg")

    def test_opaque_png_converted_without_upscaling(self):
        data, mime = process_artwork(encode(size=(90, 30)))
        self.assertEqual(mime, "image/jpeg")
        with Image.open(BytesIO(data)) as image:
            self.assertEqual(image.size, (90, 30))
            self.assertEqual(image.mode, "RGB")
            self.assertEqual(image.quantization[0][0], 3)

    def test_alpha_channel_retained_even_when_opaque(self):
        for alpha in (0, 128, 255):
            for limit in (200, 50):
                with self.subTest(alpha=alpha, limit=limit):
                    image = Image.new("RGBA", (100, 80), (10, 20, 30, alpha))
                    output = BytesIO()
                    image.save(output, format="PNG")
                    original = output.getvalue()
                    data, mime = process_artwork(original, limit)
                    self.assertEqual(mime, "image/png")
                    with Image.open(BytesIO(data)) as result:
                        self.assertEqual(result.size, (100, 80) if limit == 200 else (50, 40))
                        self.assertEqual(result.getchannel("A").getextrema(), (alpha, alpha))
                    if limit == 200:
                        self.assertEqual(data, original)

    def test_palette_transparency_and_grayscale_alpha(self):
        for mode, options in (("P", {"transparency": 0}), ("LA", {})):
            with self.subTest(mode=mode):
                data, mime = process_artwork(encode(mode, **options), 50)
                self.assertEqual(mime, "image/png")
                with Image.open(BytesIO(data)) as image:
                    self.assertEqual(image.mode, "RGBA")
                    self.assertEqual(image.size, (50, 40))

    def test_rgb_trns_transparency_is_preserved(self):
        original = encode(transparency=(0, 0, 0))
        data, mime = process_artwork(original, 50)
        self.assertEqual(mime, "image/png")
        with Image.open(BytesIO(data)) as image:
            self.assertEqual(image.convert("RGBA").getchannel("A").getextrema(), (0, 0))

    def test_exif_orientation_before_resizing(self):
        exif = Image.Exif()
        exif[274] = 6
        original = encode(size=(200, 100), fmt="JPEG", exif=exif)
        data, _ = process_artwork(original, 100)
        with Image.open(BytesIO(data)) as image:
            self.assertEqual(image.size, (50, 100))
            self.assertEqual(image.getexif().get(274, 1), 1)

    def test_embedded_profile_is_used(self):
        profile = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
        original = encode("RGBA", icc_profile=profile)
        with patch("audionirvana.artwork.ImageCms.profileToProfile", wraps=ImageCms.profileToProfile) as convert:
            data, mime = process_artwork(original)
        convert.assert_called_once()
        self.assertEqual(mime, "image/png")
        with Image.open(BytesIO(data)) as image:
            self.assertEqual(image.mode, "RGBA")
            self.assertTrue(image.info["icc_profile"])

    def test_lab_profile_converted_to_srgb(self):
        profile = ImageCms.ImageCmsProfile(ImageCms.createProfile("LAB")).tobytes()
        data, mime = process_artwork(encode("LAB", fmt="TIFF", icc_profile=profile))
        self.assertEqual(mime, "image/jpeg")
        with Image.open(BytesIO(data)) as image:
            self.assertEqual(image.mode, "RGB")
            output_profile = ImageCms.ImageCmsProfile(BytesIO(image.info["icc_profile"]))
            self.assertIn("sRGB", ImageCms.getProfileDescription(output_profile))

    def test_invalid_data_and_limits_raise(self):
        with self.assertRaises(Exception):
            process_artwork(b"broken image")
        with self.assertRaises(ValueError):
            process_artwork(encode(), 0)

    def test_fallback_keeps_original_and_warns(self):
        for original in (b"broken image", encode(icc_profile=b"invalid profile")):
            pic = Picture()
            pic.type, pic.mime, pic.data = 3, "image/png", original
            target = {}
            logger = logging.getLogger("artwork-test")
            with self.assertLogs(logger, "WARNING"), patch.object(metadata, "status_print") as warn:
                self.assertTrue(metadata._write_artwork(target, [pic], 1400, logger, Path("source.flac")))
            self.assertEqual(bytes(target["covr"][0]), original)
            self.assertEqual(target["covr"][0].imageformat, MP4Cover.FORMAT_PNG)
            warn.assert_called_once()

    def test_front_cover_selected_and_input_not_mutated(self):
        pictures = []
        for kind, size in ((4, (200, 100)), (3, (100, 200))):
            pic = Picture()
            pic.type, pic.mime, pic.data = kind, "image/jpeg", encode(size=size, fmt="JPEG")
            pictures.append(pic)
        originals = [p.data for p in pictures]
        target = {}
        self.assertTrue(metadata._write_artwork(target, pictures, 50))
        with Image.open(BytesIO(target["covr"][0])) as image:
            self.assertEqual(image.size, (25, 50))
        self.assertEqual([p.data for p in pictures], originals)
        self.assertFalse(metadata._write_artwork({}, []))

    def test_legacy_default_and_batch_setting(self):
        self.assertEqual(config.normalize({})["artwork_max_dimension"], 1200)
        self.assertEqual(config.normalize({"artwork_max_dimension": 800})["artwork_max_dimension"], 800)
        self.assertEqual(BatchContext.__dataclass_fields__["artwork_max_dimension"].default, 1200)

    def test_settings_prompt_default_custom_and_invalid(self):
        for answers, expected in (([""], 1200), (["0", "abc", "800"], 800)):
            with self.subTest(answers=answers):
                with patch.object(settings_ui, "_ask_output_location"), \
                     patch.object(settings_ui, "_ask_encoder"), \
                     patch.object(settings_ui, "ask_yes", return_value=True), \
                     patch.object(settings_ui, "ask_int", return_value=8), \
                     patch.object(settings_ui, "ask", side_effect=answers), \
                     patch.object(settings_ui, "hint"):
                    settings = settings_ui.run_full_settings(directory_mode=False)
                self.assertEqual(settings["artwork_max_dimension"], expected)

    def test_no_artwork_prompt_without_metadata(self):
        with patch.object(settings_ui, "_ask_output_location"), \
             patch.object(settings_ui, "_ask_encoder"), \
             patch.object(settings_ui, "ask_yes", return_value=False), \
             patch.object(settings_ui, "ask_int", return_value=8), \
             patch.object(settings_ui, "ask") as ask:
            settings_ui.run_full_settings(directory_mode=False)
        ask.assert_not_called()

    @unittest.skipUnless(shutil.which("ffmpeg"), "FFmpeg is required for the integration test")
    def test_real_metadata_copy_preserves_source_and_audio(self):
        with tempfile.TemporaryDirectory(prefix="audionirvana-artwork-") as folder:
            root = Path(folder)
            source, output = root / "source.flac", root / "output.m4a"
            for path, codec in ((source, "flac"), (output, "aac")):
                subprocess.run([
                    shutil.which("ffmpeg"), "-v", "error", "-f", "lavfi",
                    "-i", "anullsrc=r=44100:cl=stereo", "-t", "0.1",
                    "-c:a", codec, str(path),
                ], check=True, capture_output=True)

            def audio_packets():
                return subprocess.run([
                    shutil.which("ffmpeg"), "-v", "error", "-i", str(output),
                    "-map", "0:a:0", "-c:a", "copy", "-f", "adts", "pipe:1",
                ], check=True, capture_output=True).stdout

            original_audio = audio_packets()
            for mode, expected_format in (("RGB", MP4Cover.FORMAT_JPEG), ("RGBA", MP4Cover.FORMAT_PNG)):
                with self.subTest(mode=mode):
                    track = FLAC(source)
                    track["title"] = "Artwork integration test"
                    track.clear_pictures()
                    picture = Picture()
                    picture.type, picture.mime = 3, "image/png"
                    picture.data = encode(mode, size=(200, 100))
                    track.add_picture(picture)
                    track.save()
                    original_source = source.read_bytes()
                    # Isolate backups from the application's real run history.
                    with patch.object(metadata, "create_backup"):
                        result = metadata.copy_metadata(
                            source, output, root, logging.getLogger("integration-test"),
                            artwork_max_dimension=80,
                        )
                    self.assertEqual(result, (True, True, None))
                    self.assertEqual(source.read_bytes(), original_source)
                    self.assertEqual(audio_packets(), original_audio)
                    exported = MP4(output)
                    self.assertEqual(exported["\xa9nam"], ["Artwork integration test"])
                    cover = exported["covr"][0]
                    self.assertEqual(cover.imageformat, expected_format)
                    with Image.open(BytesIO(cover)) as image:
                        self.assertEqual(image.size, (80, 40))


if __name__ == "__main__":
    unittest.main()
