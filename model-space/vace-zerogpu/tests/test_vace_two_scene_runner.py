import unittest
from types import SimpleNamespace

import numpy as np

from vace_two_scene_runner import run_vace_two_scene_sequence


class FakePipeline:
    def __init__(self):
        self.calls = []

    def __call__(self, **kwargs):
        self.calls.append(kwargs)
        value = len(self.calls)
        frames = [
            np.full((8, 8, 3), value * 20 + offset, dtype=np.uint8)
            for offset in (0, 1, 2)
        ]
        return SimpleNamespace(frames=[frames])


class VaceTwoSceneRunnerTests(unittest.TestCase):
    def setUp(self):
        self.pipe = FakePipeline()
        self.seeds = []
        self.encoded = []

    def generator_factory(self, seed):
        self.seeds.append(seed)
        return ("generator", seed)

    def encode_clip(self, frames, scene_index):
        self.encoded.append((scene_index, frames))
        return f"/tmp/scene-{scene_index}.mp4"

    def validate_motion(self, frames):
        return {"motion_detected": True, "mean_frame_delta": 1.0}

    def test_runs_two_scenes_with_final_frame_handoff_and_distinct_seeds(self):
        initial = np.zeros((8, 8, 3), dtype=np.uint8)
        results = run_vace_two_scene_sequence(
            initial,
            ["A subject turns its head.", "The same subject walks forward."],
            self.pipe,
            generator_factory=self.generator_factory,
            encode_clip=self.encode_clip,
            validate_motion=self.validate_motion,
            base_seed=100,
        )
        self.assertEqual(len(results), 2)
        self.assertEqual(self.seeds, [100, 101])
        self.assertEqual(self.encoded[0][0], 1)
        self.assertEqual(self.encoded[1][0], 2)
        np.testing.assert_array_equal(self.pipe.calls[1]["reference_images"][0], results[0]["next_scene_reference"])
        self.assertEqual(results[1]["clip_path"], "/tmp/scene-2.mp4")

    def test_rejects_static_scene_before_encoding(self):
        with self.assertRaisesRegex(RuntimeError, "motion validation"):
            run_vace_two_scene_sequence(
                np.zeros((8, 8, 3), dtype=np.uint8),
                ["A still subject."],
                self.pipe,
                generator_factory=self.generator_factory,
                encode_clip=self.encode_clip,
                validate_motion=lambda frames: {"motion_detected": False},
            )
        self.assertEqual(self.encoded, [])

    def test_requires_encoder_and_motion_validator(self):
        with self.assertRaises(ValueError):
            run_vace_two_scene_sequence(
                np.zeros((8, 8, 3), dtype=np.uint8),
                ["A subject moves."],
                self.pipe,
                generator_factory=self.generator_factory,
                encode_clip=None,
                validate_motion=self.validate_motion,
            )


if __name__ == "__main__":
    unittest.main()
