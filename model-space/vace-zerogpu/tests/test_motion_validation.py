import unittest

import numpy as np

from motion_validation import measure_frame_motion


class MotionValidationTests(unittest.TestCase):
    def test_rejects_identical_frames(self):
        frame = np.zeros((16, 16, 3), dtype=np.uint8)
        result = measure_frame_motion([frame, frame.copy()])
        self.assertFalse(result["motion_detected"])
        self.assertEqual(result["max_adjacent_frame_mae"], 0.0)

    def test_detects_real_pixel_change(self):
        first = np.zeros((16, 16, 3), dtype=np.uint8)
        second = first.copy()
        second[4:12, 4:12] = 255
        result = measure_frame_motion([first, second])
        self.assertTrue(result["motion_detected"])
        self.assertGreater(result["moving_frame_pairs"], 0)

    def test_requires_two_frames(self):
        with self.assertRaises(ValueError):
            measure_frame_motion([np.zeros((2, 2, 3), dtype=np.uint8)])

    def test_rejects_mismatched_dimensions(self):
        with self.assertRaises(ValueError):
            measure_frame_motion([
                np.zeros((2, 2, 3), dtype=np.uint8),
                np.zeros((3, 2, 3), dtype=np.uint8),
            ])


if __name__ == "__main__":
    unittest.main()
