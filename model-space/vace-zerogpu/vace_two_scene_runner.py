"""CPU-testable bridge from the VACE adapter to the two-scene orchestrator.

The caller supplies the loaded pipeline, GPU generator factory, motion
validator, and clip encoder. This module does not allocate GPUs, schedule
jobs, or store user assets.
"""
from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

from scene_sequence import run_scene_sequence
from vace_scene_adapter import generate_vace_scene_frames


def run_vace_two_scene_sequence(
    initial_reference: Any,
    prompts: Sequence[str],
    pipe: Any,
    *,
    generator_factory: Callable[[int], Any],
    encode_clip: Callable[[Sequence[Any], int], str],
    validate_motion: Callable[[Sequence[Any]], dict],
    base_seed: int = 20261208,
) -> list[dict]:
    """Generate and encode at most two VACE scenes with final-frame handoff.

    encode_clip runs after each inference call and should perform CPU-side
    encoding. validate_motion must reject static output.
    """
    if not callable(encode_clip) or not callable(validate_motion):
        raise ValueError("encode_clip and validate_motion callbacks are required.")

    def generate(reference: Any, prompt: str, scene_index: int, scene_seed: int):
        frames, model_metrics = generate_vace_scene_frames(
            pipe,
            reference,
            prompt,
            scene_index,
            scene_seed,
            generator_factory=generator_factory,
        )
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
