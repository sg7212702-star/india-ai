import unittest
from types import SimpleNamespace

from vace_scene_adapter import generate_vace_scene_frames


class FakePipe:
    def __init__(self, frames):
        self.frames = frames
        self.kwargs = None

    def __call__(self, **kwargs):
        self.kwargs = kwargs
        return SimpleNamespace(frames=[self.frames])


class VaceSceneAdapterTests(unittest.TestCase):
    def test_passes_reference_prompt_and_scene_seed_to_pipeline(self):
        reference = object()
        frames = [object(), object(), object()]
        pipe = FakePipe(frames)
        made_seeds = []

        def generator_factory(seed):
            made_seeds.append(seed)
            return ("generator", seed)

        result, metrics = generate_vace_scene_frames(
            pipe, reference, "A bird turns its head", 2, 987,
            generator_factory=generator_factory,
        )
        self.assertEqual(result, frames)
        self.assertEqual(pipe.kwargs["reference_images"], [reference])
        self.assertEqual(pipe.kwargs["prompt"], "A bird turns its head")
        self.assertEqual(pipe.kwargs["generator"], ("generator", 987))
        self.assertEqual(made_seeds, [987])
        self.assertEqual(metrics["scene_index"], 2)
        self.assertTrue(metrics["reference_conditioned"])

    def test_rejects_missing_reference(self):
        with self.assertRaisesRegex(ValueError, "reference image"):
            generate_vace_scene_frames(
                FakePipe([1, 2]), None, "move", 1, 1,
                generator_factory=lambda seed: seed,
            )

    def test_rejects_invalid_seed(self):
        with self.assertRaisesRegex(ValueError, "scene_seed"):
            generate_vace_scene_frames(
                FakePipe([1, 2]), object(), "move", 1, -1,
                generator_factory=lambda seed: seed,
            )

    def test_rejects_still_output(self):
        with self.assertRaisesRegex(RuntimeError, "at least two frames"):
            generate_vace_scene_frames(
                FakePipe([1]), object(), "move", 1, 1,
                generator_factory=lambda seed: seed,
            )


if __name__ == "__main__":
    unittest.main()
