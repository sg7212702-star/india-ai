"""Safe reference-frame handoff between sequential scene generations."""
from __future__ import annotations

import numpy as np


def make_next_scene_reference(frames):
    """Return an owned RGB uint8 copy of the preceding clip's final frame.

    The copy prevents downstream preprocessing from mutating the decoded
    frame buffer. This helper does not claim semantic character consistency;
    that must be evaluated separately after the next model generation.
    """
    if frames is None or len(frames) < 2:
        raise ValueError("A completed scene must contain at least two frames.")

    normalized = []
    expected_shape = None
    for frame in frames:
        array = np.asarray(frame)
        if array.ndim != 3 or array.shape[2] not in (3, 4):
            raise ValueError("Scene frames must be RGB or RGBA images.")
        if expected_shape is None:
            expected_shape = array.shape[:2]
        elif array.shape[:2] != expected_shape:
            raise ValueError("All scene frames must have the same dimensions.")
        if array.dtype != np.uint8:
            if np.issubdtype(array.dtype, np.floating) and array.size and float(array.max()) <= 1.0:
                array = array * 255.0
            array = np.clip(array, 0, 255).astype(np.uint8)
        if array.shape[2] == 4:
            array = array[:, :, :3]
        normalized.append(array)

    return np.array(normalized[-1], dtype=np.uint8, copy=True)
