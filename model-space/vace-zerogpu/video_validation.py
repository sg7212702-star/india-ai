"""Decode-level validation for generated MP4 motion clips.

This checks that an encoder produced a readable video stream, not merely a
non-empty file. It does not assess semantic motion or character consistency.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

import imageio_ffmpeg


def validate_mp4(path: str | Path, *, min_frames: int = 2) -> dict[str, Any]:
    """Decode a clip and return measured metadata; raise on corrupt/empty media."""
    video_path = Path(path)
    if not video_path.is_file() or video_path.stat().st_size <= 0:
        raise ValueError("MP4 file is missing or empty.")
    if not isinstance(min_frames, int) or isinstance(min_frames, bool) or min_frames < 2:
        raise ValueError("min_frames must be an integer of at least 2.")

    reader = imageio_ffmpeg.read_frames(str(video_path))
    try:
        metadata = next(reader)
        size = metadata.get("size")
        fps = metadata.get("fps")
        if not size or len(size) != 2 or min(size) <= 0:
            raise ValueError("MP4 has invalid frame dimensions.")
        if not isinstance(fps, (int, float)) or fps <= 0:
            raise ValueError("MP4 has invalid frame rate.")

        decoded_frames = 0
        for frame in reader:
            if not frame:
                raise ValueError("MP4 contains an empty decoded frame.")
            decoded_frames += 1
        if decoded_frames < min_frames:
            raise ValueError(f"MP4 decoded only {decoded_frames} frames; at least {min_frames} required.")

        duration = metadata.get("duration")
        return {
            "mp4_decode_valid": True,
            "decoded_frame_count": decoded_frames,
            "width": int(size[0]),
            "height": int(size[1]),
            "fps": float(fps),
            "duration_seconds": float(duration) if duration is not None else None,
            "file_size_bytes": video_path.stat().st_size,
        }
    finally:
        close = getattr(reader, "close", None)
        if callable(close):
            close()
