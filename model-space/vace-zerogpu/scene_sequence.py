"""Bounded sequential scene orchestration with explicit reference-frame handoff.

Each scene receives a deterministic but distinct seed. The callback is
injected so this contract can be tested on CPU without model weights/GPU.
"""
from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

from scene_continuity import make_next_scene_reference

MAX_BENCHMARK_SCENES = 2
MAX_SEED = 2**31 - 1


def run_scene_sequence(
    initial_reference: Any,
    prompts: Sequence[str],
    generate_scene: Callable[[Any, str, int, int], tuple[Sequence[Any], str, dict]],
    *,
    max_scenes: int = MAX_BENCHMARK_SCENES,
    base_seed: int = 20261208,
) -> list[dict]:
    """Generate scenes in order, passing each clip's final frame to the next.

    generate_scene(reference, prompt, scene_index, scene_seed) must return
    (frames, clip_path, metrics). Seeds are reproducible and distinct per
    scene. This validates handoff mechanics, not semantic identity preservation.
    """
    if initial_reference is None:
        raise ValueError("An initial reference image is required.")
    if not isinstance(prompts, (list, tuple)) or not prompts:
        raise ValueError("Provide at least one scene prompt.")
    if not isinstance(base_seed, int) or isinstance(base_seed, bool) or not 0 <= base_seed <= MAX_SEED:
        raise ValueError(f"base_seed must be an integer from 0 to {MAX_SEED}.")
    if not isinstance(max_scenes, int) or isinstance(max_scenes, bool) or max_scenes < 1:
        raise ValueError("max_scenes must be a positive integer.")
    if len(prompts) > max_scenes:
        raise ValueError(f"This benchmark supports at most {max_scenes} scenes.")

    clean_prompts = []
    for index, prompt in enumerate(prompts, start=1):
        clean = str(prompt or "").strip()
        if not clean:
            raise ValueError(f"Scene {index} prompt cannot be empty.")
        if len(clean) > 1200:
            raise ValueError(f"Scene {index} prompt exceeds 1,200 characters.")
        clean_prompts.append(clean)

    reference = initial_reference
    results = []
    for index, prompt in enumerate(clean_prompts, start=1):
        scene_seed = (base_seed + index - 1) % (MAX_SEED + 1)
        frames, clip_path, metrics = generate_scene(reference, prompt, index, scene_seed)
        if not clip_path:
            raise RuntimeError(f"Scene {index} did not produce a clip path.")
        if not isinstance(metrics, dict):
            raise RuntimeError(f"Scene {index} did not return metrics.")
        next_reference = make_next_scene_reference(frames)
        results.append({
            "scene_index": index,
            "scene_seed": scene_seed,
            "prompt": prompt,
            "clip_path": str(clip_path),
            "metrics": dict(metrics),
            "next_scene_reference": next_reference,
        })
        reference = next_reference
    return results
