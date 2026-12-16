"""Atomic MP4 export: encode a clip, decode-verify it, and only then publish its path."""
from __future__ import annotations

from pathlib import Path
from typing import Any, Callable, Sequence


def export_validated_mp4(
    frames: Sequence[Any],
    output_path: str | Path,
    *,
    fps: int,
    export_fn: Callable[[Sequence[Any], str, int], Any],
    validate_fn: Callable[[str | Path], dict[str, Any]],
) -> dict[str, Any]:
    """Write an MP4 and return its verified metadata; remove invalid partial output."""
    destination = Path(output_path)
    if not frames or len(frames) < 2:
        raise ValueError("At least two frames are required for an MP4 clip.")
    if not isinstance(fps, int) or isinstance(fps, bool) or fps <= 0:
        raise ValueError("fps must be a positive integer.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    try:
        export_fn(frames, str(destination), fps)
        if not destination.is_file() or destination.stat().st_size <= 0:
            raise ValueError("Encoder did not create a non-empty MP4.")
        metadata = validate_fn(destination)
        if metadata.get("mp4_decode_valid") is not True:
            raise ValueError("MP4 decode validator did not confirm the output.")
        return {"path": str(destination), **metadata}
    except Exception:
        destination.unlink(missing_ok=True)
        raise
