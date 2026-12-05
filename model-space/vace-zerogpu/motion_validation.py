"""Lightweight checks that distinguish generated motion from a still frame."""
from __future__ import annotations

import numpy as np


def measure_frame_motion(frames, threshold: float = 0.5) -> dict:
    """Measure adjacent-frame mean absolute pixel change (0..255 scale)."""
    if frames is None or len(frames) < 2:
        raise ValueError("At least two decoded frames are required.")

    scores = []
    previous = np.asarray(frames[0]).astype(np.int16)
    for frame in frames[1:]:
        current = np.asarray(frame).astype(np.int16)
        if current.shape != previous.shape:
            raise ValueError("All frames must have the same dimensions.")
        scores.append(float(np.mean(np.abs(current - previous))))
        previous = current

    maximum = max(scores, default=0.0)
    average = float(np.mean(scores)) if scores else 0.0
    return {
        "motion_detected": maximum >= threshold,
        "motion_threshold": threshold,
        "max_adjacent_frame_mae": round(maximum, 4),
        "average_adjacent_frame_mae": round(average, 4),
        "moving_frame_pairs": sum(score >= threshold for score in scores),
        "frame_pairs_checked": len(scores),
    }
