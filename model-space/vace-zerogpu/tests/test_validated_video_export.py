import tempfile
import unittest
from pathlib import Path

from validated_video_export import export_validated_mp4


class ValidatedVideoExportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.output = Path(self.temp.name) / "scene.mp4"

    def test_returns_path_only_after_decode_validation(self):
        calls = []
        def export(frames, path, fps):
            calls.append(("export", fps))
            Path(path).write_bytes(b"mp4")
        def validate(path):
            calls.append(("validate", Path(path).exists()))
            return {"mp4_decode_valid": True, "decoded_frame_count": 3}
        result = export_validated_mp4(
            [1, 2, 3], self.output, fps=16,
            export_fn=export, validate_fn=validate,
        )
        self.assertEqual(calls, [("export", 16), ("validate", True)])
        self.assertEqual(result["decoded_frame_count"], 3)
        self.assertEqual(result["path"], str(self.output))

    def test_removes_file_when_decode_validation_fails(self):
        def export(frames, path, fps):
            Path(path).write_bytes(b"bad")
        def validate(path):
            raise ValueError("corrupt MP4")
        with self.assertRaisesRegex(ValueError, "corrupt MP4"):
            export_validated_mp4(
                [1, 2], self.output, fps=16,
                export_fn=export, validate_fn=validate,
            )
        self.assertFalse(self.output.exists())

    def test_rejects_single_frame_before_encoding(self):
        def unexpected(*args):
            self.fail("encoder must not run")
        with self.assertRaisesRegex(ValueError, "two frames"):
            export_validated_mp4(
                [1], self.output, fps=16,
                export_fn=unexpected, validate_fn=unexpected,
            )

    def test_rejects_unverified_validator_result(self):
        self.output.write_bytes(b"old")
        def export(frames, path, fps):
            Path(path).write_bytes(b"new")
        with self.assertRaisesRegex(ValueError, "did not confirm"):
            export_validated_mp4(
                [1, 2], self.output, fps=16,
                export_fn=export,
                validate_fn=lambda _path: {"mp4_decode_valid": False},
            )
        self.assertFalse(self.output.exists())


if __name__ == "__main__":
    unittest.main()
