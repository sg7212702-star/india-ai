"""Tests for exact final-frame handoff into the next scene."""
import unittest

import numpy as np

from scene_continuity import make_next_scene_reference


class SceneContinuityTests(unittest.TestCase):
    def test_returns_exact_last_frame_as_rgb_copy(self):
        first = np.zeros((8, 12, 3), dtype=np.uint8)
        last = np.full((8, 12, 3), 127, dtype=np.uint8)
        result = make_next_scene_reference([first, last])
        np.testing.assert_array_equal(result, last)
        self.assertEqual(result.shape, (8, 12, 3))
        self.assertIsNot(result, last)

    def test_drops_alpha_channel(self):
        frames = [np.zeros((4, 4, 4), dtype=np.uint8), np.full((4, 4, 4), 200, dtype=np.uint8)]
        result = make_next_scene_reference(frames)
        self.assertEqual(result.shape, (4, 4, 3))
        self.assertTrue(np.all(result == 200))

    def test_rejects_single_frame(self):
        with self.assertRaises(ValueError):
            make_next_scene_reference([np.zeros((4, 4, 3), dtype=np.uint8)])

    def test_rejects_dimension_changes(self):
        with self.assertRaises(ValueError):
            make_next_scene_reference([
                np.zeros((4, 4, 3), dtype=np.uint8),
                np.zeros((5, 4, 3), dtype=np.uint8),
            ])


if __name__ == "__main__":
    unittest.main()
