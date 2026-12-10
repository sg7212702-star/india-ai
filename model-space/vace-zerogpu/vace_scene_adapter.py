"""Model adapter contract for deterministic, sequential VACE scene inference.

This module is deliberately dependency-injected so its contract can be tested
on CPU. The caller owns GPU scheduling, video encoding, and private storage.
"""
from __future__ import annotations

from collections.abc import Callable
from typing import Any


def generate_vace_scene_frames(
    pipe: Any,
    reference_image: Any,
    prompt: str,
    scene_index: int,
    scene_seed: int,
    *,
    generator_factory: Callable[[int], Any],
    height: int = 480,
    width: int = 832,
    num_frames: int = 41,
    num_inference_steps: int = 20,
    guidance_scale: float = 5.0,
) -> tuple[list[Any], dict]:
    """Call a VACE-compatible pipeline with an explicit reference and seed.

    This is one scene's inference adapter, not a multi-scene GPU scheduler.
    """
    if reference_image is None:
        raise ValueError("A reference image is required.")
    clean_prompt = str(prompt or "").strip()
    if not clean_prompt or len(clean_prompt) > 1200:
        raise ValueError("prompt must contain 1 to 1,200 characters.")
    if isinstance(scene_index, bool) or not isinstance(scene_index, int) or scene_index < 1:
        raise ValueError("scene_index must be a positive integer.")
    if isinstance(scene_seed, bool) or not isinstance(scene_seed, int) or not 0 <= scene_seed <= 2**31 - 1:
        raise ValueError("scene_seed must be a non-negative 31-bit integer.")
    for name, value in (("height", height), ("width", width), ("num_frames", num_frames), ("num_inference_steps", num_inference_steps)):
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ValueError(f"{name} must be a positive integer.")

    generator = generator_factory(scene_seed)
    result = pipe(
        prompt=clean_prompt,
        reference_images=[reference_image],
        height=height,
        width=width,
        num_frames=num_frames,
        num_inference_steps=num_inference_steps,
        guidance_scale=guidance_scale,
        generator=generator,
    )
    try:
        frames = list(result.frames[0])
    except (AttributeError, IndexError, TypeError) as error:
        raise RuntimeError("VACE returned an invalid frames structure.") from error
    if len(frames) < 2:
        raise RuntimeError("VACE must return at least two frames.")
    return frames, {
        "scene_index": scene_index,
        "scene_seed": scene_seed,
        "frame_count": len(frames),
        "reference_conditioned": True,
    }
