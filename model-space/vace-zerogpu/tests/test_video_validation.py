import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from video_validation import validate_mp4


class VideoValidationTests(unittest.TestCase):
    def make_file(self):
        temp = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
        temp.write(b"not-empty")
        temp.close()
        self.addCleanup(Path(temp.name).unlink, missing_ok=True)
        return temp.name

    def test_accepts_readable_multi_frame_mp4(self):
        def reader(_path):
            yield {"size": (832, 480), "fps": 16, "duration": 2.56}
            yield b"frame-one"
            yield b"frame-two"
            yield b"frame-three"

        with patch("video_validation.imageio_ffmpeg.read_frames", side_effect=reader):
            result = validate_mp4(self.make_file())
        self.assertTrue(result["mp4_decode_valid"])
        self.assertEqual(result["decoded_frame_count"], 3)
        self.assertEqual(result["width"], 832)
        self.assertEqual(result["fps"], 16.0)

    def test_rejects_stream_with_too_few_frames(self):
        def reader(_path):
            yield {"size": (832, 480), "fps": 16}
            yield b"one"

        with patch("video_validation.imageio_ffmpeg.read_frames", side_effect=reader):
            with self.assertRaisesRegex(ValueError, "at least 2 required"):
                validate_mp4(self.make_file())

    def test_rejects_invalid_metadata(self):
        def reader(_path):
            yield {"size": (0, 480), "fps": 16}

        with patch("video_validation.imageio_ffmpeg.read_frames", side_effect=reader):
            with self.assertRaisesRegex(ValueError, "dimensions"):
                validate_mp4(self.make_file())

    def test_rejects_missing_file(self):
        with self.assertRaisesRegex(ValueError, "missing or empty"):
            validate_mp4("/definitely/not/a/video.mp4")


if __name__ == "__main__":
    unittest.main()
