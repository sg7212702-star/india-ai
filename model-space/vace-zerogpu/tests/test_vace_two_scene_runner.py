import unittest
from types import SimpleNamespace

import numpy as np

from vace_two_scene_runner import run_vace_two_scene_sequence


class VaceTwoSceneRunnerTests(unittest.TestCase):
    def setUp(self):
        self.inference_calls = []
        self.seeds = []
        self.encoded = []

    def infer_scene(self, reference, prompt, scene_index, scene_seed):
        # Represents a single invocation of a production @spaces.GPU function.
        self.inference_calls.append((reference.copy(), prompt, scene_index, scene_seed))
        self.seeds.append(scene_seed)
        value = scene_index * 20
        frames = [
            np.full((8, 8, 3), value + offset, dtype=np.uint8)
            for offset in (0, 1, 2)
        ]
        return frames, {"model_call": scene_index, "gpu_lease_boundary": True}

    def encode_clip(self, frames, scene_index):
        self.encoded.append(scene_index)
        return f"/tmp/scene-{scene_index}.mp4"

    def validate_motion(self, frames):
        return {"motion_detected": True, "mean_frame_delta": 1.0}

    def test_runs_two_scenes_sequentially_with_handoff_and_distinct_seeds(self):
        initial = np.zeros((8, 8, 3), dtype=np.uint8)
        results = run_vace_two_scene_sequence(
            initial,
            ["A subject turns its head.", "The same subject walks forward."],
            infer_scene=self.infer_scene,
            encode_clip=self.encode_clip,
            validate_motion=self.validate_motion,
            base_seed=100,
        )
        self.assertEqual(len(results), 2)
        self.assertEqual(self.seeds, [100, 101])
        self.assertEqual(self.encoded, [1, 2])
        np.testing.assert_array_equal(
            self.inference_calls[1][0], results[0]["next_scene_reference"]
        )
        self.assertEqual(self.inference_calls[1][2:], (2, 101))
        self.assertEqual(results[1]["clip_path"], "/tmp/scene-2.mp4")

    def test_rejects_static_scene_before_encoding(self):
        with self.assertRaisesRegex(RuntimeError, "motion validation"):
            run_vace_two_scene_sequence(
                np.zeros((8, 8, 3), dtype=np.uint8),
                ["A still subject."],
                infer_scene=self.infer_scene,
                encode_clip=self.encode_clip,
                validate_motion=lambda frames: {"motion_detected": False},
            )
        self.assertEqual(self.encoded, [])

    def test_requires_gpu_leased_inference_callback(self):
        with self.assertRaises(ValueError):
            run_vace_two_scene_sequence(
                np.zeros((8, 8, 3), dtype=np.uint8),
                ["A subject moves."],
                infer_scene=None,
                encode_clip=self.encode_clip,
                validate_motion=self.validate_motion,
            )

    def test_rejects_more_than_two_scenes(self):
        with self.assertRaisesRegex(ValueError, "at most 2 scenes"):
            run_vace_two_scene_sequence(
                np.zeros((8, 8, 3), dtype=np.uint8),
                ["One.", "Two.", "Three."],
                infer_scene=self.infer_scene,
                encode_clip=self.encode_clip,
                validate_motion=self.validate_motion,
            )


if __name__ == "__main__":
    unittest.main()
