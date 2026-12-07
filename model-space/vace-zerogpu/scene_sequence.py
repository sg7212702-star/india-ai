"""Bounded sequential scene orchestration with explicit reference-frame handoff.

This module is deliberately model-agnostic so the sequence contract can be
unit-tested on CPU without downloading weights or consuming GPU quota.
"""
from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any

import numpy as np

from scene_continuity import make_next_scene_reference

MAX_BENCHMARK_SCENES = 2


def run_scene_sequence(
    initial_reference: Any,
    prompts: Sequence[str],
    generate_scene: Callable[[Any, str, int], tuple[Sequence[Any], str, dict]],
    *,
    max_scenes: int = MAX_BENCHMARK_SCENES,
) -> list[dict]:
    """Generate scenes in order, passing each clip's final frame to the next.

    generate_scene(reference, prompt, scene_index) must return
    (frames, clip_path, metrics). It is injected so tests never need a GPU.
    This validates handoff mechanics, not semantic identity preservation.
    """
    if initial_reference is None:
        raise ValueError("An initial reference image is required.")
    if not isinstance(prompts, (list, tuple)) or not prompts:
        raise ValueError("Provide at least one scene prompt.")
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
        frames, clip_path, metrics = generate_scene(reference, prompt, index)
        if not clip_path:
            raise RuntimeError(f"Scene {index} did not produce a clip path.")
        if not isinstance(metrics, dict):
            raise RuntimeError(f"Scene {index} did not return metrics.")
        next_reference = make_next_scene_reference(frames)
        results.append({
            "scene_index": index,
            "prompt": prompt,
            "clip_path": str(clip_path),
            "metrics": dict(metrics),
            "next_scene_reference": next_reference,
        })
        reference = next_reference
    return results
