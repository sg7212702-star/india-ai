"""Lease-safe sequential orchestration for two VACE scenes.

Pass a callable backed by a @spaces.GPU function as infer_scene. This keeps
each model invocation inside a ZeroGPU lease; CPU validation/encoding remains
outside the lease. The module itself never accesses CUDA or pipeline weights.
"""
from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

from scene_sequence import run_scene_sequence


def run_vace_two_scene_sequence(
    initial_reference: Any,
    prompts: Sequence[str],
    *,
    infer_scene: Callable[[Any, str, int, int], tuple[Sequence[Any], dict]],
    encode_clip: Callable[[Sequence[Any], int], str],
    validate_motion: Callable[[Sequence[Any]], dict],
    base_seed: int = 20261208,
) -> list[dict]:
    """Run at most two sequential scenes through an externally leased inferer.

    infer_scene(reference, prompt, scene_index, seed) must perform exactly one
    model call and return (frames, model_metrics). In production it should be
    the callable decorated with @spaces.GPU. It is called once per scene,
    sequentially, so the second call starts only after the first lease ends.
    """
    if not callable(infer_scene):
        raise ValueError("infer_scene must be a callable GPU-leased inference function.")
    if not callable(encode_clip) or not callable(validate_motion):
        raise ValueError("encode_clip and validate_motion callbacks are required.")

    def generate(reference: Any, prompt: str, scene_index: int, scene_seed: int):
        frames, model_metrics = infer_scene(reference, prompt, scene_index, scene_seed)
        if not isinstance(model_metrics, dict):
            raise RuntimeError(f"Scene {scene_index} returned invalid model metrics.")
        motion_metrics = validate_motion(frames)
        if not isinstance(motion_metrics, dict) or motion_metrics.get("motion_detected") is not True:
            raise RuntimeError(f"Scene {scene_index} failed motion validation.")
        clip_path = encode_clip(frames, scene_index)
        if not isinstance(clip_path, str) or not clip_path.strip():
            raise RuntimeError(f"Scene {scene_index} encoder returned no clip path.")
        return frames, clip_path, {**model_metrics, **motion_metrics}

    return run_scene_sequence(
        initial_reference,
        prompts,
        generate,
        max_scenes=2,
        base_seed=base_seed,
    )
