"""CPU-only tests for bounded two-scene orchestration and seed control."""
import unittest

import numpy as np

from scene_sequence import MAX_SEED, run_scene_sequence


class SceneSequenceTests(unittest.TestCase):
    def test_second_scene_receives_first_scenes_last_frame(self):
        initial = np.zeros((6, 8, 3), dtype=np.uint8)
        first_frames = [
            np.full((6, 8, 3), 10, dtype=np.uint8),
            np.full((6, 8, 3), 20, dtype=np.uint8),
        ]
        second_frames = [
            np.full((6, 8, 3), 30, dtype=np.uint8),
            np.full((6, 8, 3), 40, dtype=np.uint8),
        ]
        calls = []

        def fake_generate(reference, prompt, index, seed):
            calls.append((np.array(reference, copy=True), prompt, index, seed))
            return (first_frames if index == 1 else second_frames,
                    f"/tmp/scene-{index}.mp4", {"frame_count": 2})

        results = run_scene_sequence(initial, ["turn head", "walk forward"], fake_generate)
        self.assertEqual(len(results), 2)
        self.assertEqual(calls[1][1:3], ("walk forward", 2))
        np.testing.assert_array_equal(calls[1][0], first_frames[-1])
        self.assertEqual(results[1]["clip_path"], "/tmp/scene-2.mp4")

    def test_each_scene_gets_a_distinct_reproducible_seed(self):
        received = []

        def fake_generate(reference, prompt, index, seed):
            received.append(seed)
            frames = [np.zeros((4, 4, 3), dtype=np.uint8),
                      np.full((4, 4, 3), index, dtype=np.uint8)]
            return frames, f"/tmp/{index}.mp4", {}

        first = run_scene_sequence(np.zeros((4, 4, 3), dtype=np.uint8),
                                   ["one", "two"], fake_generate, base_seed=1234)
        self.assertEqual(received, [1234, 1235])
        self.assertEqual([item["scene_seed"] for item in first], [1234, 1235])

    def test_seed_wraps_at_supported_maximum(self):
        received = []

        def fake_generate(reference, prompt, index, seed):
            received.append(seed)
            frames = [np.zeros((4, 4, 3), dtype=np.uint8),
                      np.full((4, 4, 3), index, dtype=np.uint8)]
            return frames, f"/tmp/{index}.mp4", {}

        run_scene_sequence(np.zeros((4, 4, 3), dtype=np.uint8),
                           ["one", "two"], fake_generate, base_seed=MAX_SEED)
        self.assertEqual(received, [MAX_SEED, 0])

    def test_rejects_invalid_seed(self):
        with self.assertRaises(ValueError):
            run_scene_sequence(np.zeros((2, 2, 3), dtype=np.uint8),
                               ["one"], lambda *_: ([], "/tmp/x.mp4", {}),
                               base_seed=-1)

    def test_rejects_more_than_two_scenes_by_default(self):
        with self.assertRaises(ValueError):
            run_scene_sequence(
                np.zeros((2, 2, 3), dtype=np.uint8),
                ["one", "two", "three"],
                lambda *_: ([], "/tmp/x.mp4", {}),
            )

    def test_rejects_empty_prompt(self):
        with self.assertRaises(ValueError):
            run_scene_sequence(
                np.zeros((2, 2, 3), dtype=np.uint8),
                ["   "],
                lambda *_: ([], "/tmp/x.mp4", {}),
            )

    def test_rejects_missing_clip(self):
        with self.assertRaises(RuntimeError):
            run_scene_sequence(
                np.zeros((2, 2, 3), dtype=np.uint8),
                ["one"],
                lambda *_: ([np.zeros((2, 2, 3), dtype=np.uint8),
                             np.ones((2, 2, 3), dtype=np.uint8)], "", {}),
            )


if __name__ == "__main__":
    unittest.main()
