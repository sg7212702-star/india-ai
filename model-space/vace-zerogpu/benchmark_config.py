"""CPU-safe helpers for reproducible VACE benchmark configuration."""
MAX_SEED = 2**31 - 1


def validate_scene_seed(value):
    """Return a valid torch-compatible non-negative 31-bit scene seed."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError("scene_seed must be an integer.")
    if not 0 <= value <= MAX_SEED:
        raise ValueError(f"scene_seed must be between 0 and {MAX_SEED}.")
    return value


def frame_timing(frame_count, fps):
    """Return visual frame-span and nominal encoded duration separately."""
    if isinstance(frame_count, bool) or not isinstance(frame_count, int) or frame_count < 1:
        raise ValueError("frame_count must be a positive integer.")
    if isinstance(fps, bool) or not isinstance(fps, (int, float)) or fps <= 0:
        raise ValueError("fps must be positive.")
    return {
        "frame_span_seconds": round((frame_count - 1) / fps, 6),
        "encoded_nominal_duration_seconds": round(frame_count / fps, 6),
    }
