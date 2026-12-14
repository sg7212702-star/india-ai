import os
import re
import tempfile
import time
from pathlib import Path

# ZeroGPU must patch torch before any framework can initialize CUDA.
# Keep this as the first third-party import (before Gradio, NumPy, or Torch).
import spaces

GRADIO_TEMP_DIR = os.environ.setdefault("GRADIO_TEMP_DIR", "/tmp/gradio-vace-benchmark")
Path(GRADIO_TEMP_DIR).mkdir(parents=True, exist_ok=True)

import gradio as gr
import numpy as np
import torch
import diffusers
from PIL import Image
from diffusers import AutoencoderKLWan, WanVACEPipeline
from diffusers.utils import export_to_video
from diffusers.schedulers.scheduling_unipc_multistep import UniPCMultistepScheduler
from benchmark_config import MAX_SEED, frame_timing, validate_scene_seed
from motion_validation import measure_frame_motion
from scene_continuity import make_next_scene_reference
from vace_two_scene_runner import run_vace_two_scene_sequence

MODEL_ID = "Wan-AI/Wan2.1-VACE-1.3B-diffusers"
DEFAULT_MODEL_REVISION = "72ff8bd56b6b08396fcab29d552845c6db9bfb57"
MODEL_REVISION = os.environ.get("MODEL_REVISION", DEFAULT_MODEL_REVISION).strip()
OUTPUT_FPS = 16
OUTPUT_HEIGHT = 480
OUTPUT_WIDTH = 832
OUTPUT_FRAMES = 41  # 4n + 1; about 2.56 seconds at 16 fps
INFERENCE_STEPS = 20
MAX_IMAGE_PIXELS = 4_000_000
MAX_PROMPT_CHARS = 1_200

if not re.fullmatch(r"[0-9a-f]{40}", MODEL_REVISION):
    raise RuntimeError(
        "Set MODEL_REVISION to the exact 40-character commit SHA of "
        "Wan-AI/Wan2.1-VACE-1.3B-diffusers. Mutable model revisions are disabled."
    )

# ZeroGPU requires model placement at module startup. The actual GPU is allocated
# only while a function decorated with @spaces.GPU is running.
vae = AutoencoderKLWan.from_pretrained(
    MODEL_ID,
    subfolder="vae",
    revision=MODEL_REVISION,
    torch_dtype=torch.float32,
)
pipe = WanVACEPipeline.from_pretrained(
    MODEL_ID,
    revision=MODEL_REVISION,
    vae=vae,
    torch_dtype=torch.bfloat16,
)
pipe.scheduler = UniPCMultistepScheduler.from_config(
    pipe.scheduler.config,
    flow_shift=3.0,
)
pipe.to("cuda")
pipe.set_progress_bar_config(disable=True)


def _to_pil(frame):
    if isinstance(frame, Image.Image):
        return frame.convert("RGB")

    array = np.asarray(frame)
    if array.dtype != np.uint8:
        if np.issubdtype(array.dtype, np.floating) and array.size and float(array.max()) <= 1.0:
            array = array * 255.0
        array = np.clip(array, 0, 255).astype(np.uint8)
    return Image.fromarray(array).convert("RGB")


@spaces.GPU(duration=240)
def _run_vace(reference_image, prompt, scene_seed):
    torch.cuda.synchronize()
    torch.cuda.reset_peak_memory_stats()
    started = time.perf_counter()

    result = pipe(
        prompt=prompt,
        reference_images=[reference_image],
        height=OUTPUT_HEIGHT,
        width=OUTPUT_WIDTH,
        num_frames=OUTPUT_FRAMES,
        num_inference_steps=INFERENCE_STEPS,
        guidance_scale=5.0,
        generator=torch.Generator(device="cuda").manual_seed(scene_seed),
    )
    torch.cuda.synchronize()
    elapsed = time.perf_counter() - started

    raw_frames = result.frames[0]
    if raw_frames is None or len(raw_frames) < 2:
        raise RuntimeError("The VACE pipeline returned fewer than two frames.")

    properties = torch.cuda.get_device_properties(0)
    metrics = {
        "status": "motion_frames_generated",
        "model_id": MODEL_ID,
        "model_revision": MODEL_REVISION,
        "gpu_name": torch.cuda.get_device_name(0),
        "gpu_total_vram_gib": round(properties.total_memory / (1024 ** 3), 2),
        "gpu_peak_allocated_gib": round(torch.cuda.max_memory_allocated() / (1024 ** 3), 2),
        "gpu_peak_reserved_gib": round(torch.cuda.max_memory_reserved() / (1024 ** 3), 2),
        "gpu_function_wall_seconds": round(elapsed, 2),
        "torch_version": torch.__version__,
        "diffusers_version": diffusers.__version__,
        "width": OUTPUT_WIDTH,
        "height": OUTPUT_HEIGHT,
        "fps": OUTPUT_FPS,
        "frame_count": len(raw_frames),
        **frame_timing(len(raw_frames), OUTPUT_FPS),
        "scene_seed": scene_seed,
        "audio_included": False,
    }
    # Return decoded frames to CPU. MP4 encoding happens after the ZeroGPU
    # function exits so video encoding does not consume the limited GPU quota.
    return list(raw_frames), metrics


def generate_motion(reference_image, prompt, scene_seed):
    if not isinstance(reference_image, Image.Image):
        raise gr.Error("Upload one reference image first.")
    if reference_image.width < 64 or reference_image.height < 64:
        raise gr.Error("The reference image must be at least 64 × 64 pixels.")
    if reference_image.width * reference_image.height > MAX_IMAGE_PIXELS:
        raise gr.Error("The reference image is too large. Use an image up to 4 megapixels.")

    clean_prompt = str(prompt or "").strip()
    if not clean_prompt or len(clean_prompt) > MAX_PROMPT_CHARS:
        raise gr.Error("Enter a visual prompt between 1 and 1,200 characters.")

    try:
        scene_seed = validate_scene_seed(scene_seed)
    except ValueError as error:
        raise gr.Error(str(error)) from error

    try:
        raw_frames, metrics = _run_vace(reference_image.convert("RGB"), clean_prompt, int(scene_seed))
        frames = [_to_pil(frame) for frame in raw_frames]
        motion_metrics = measure_frame_motion([np.asarray(frame) for frame in frames])
        metrics.update(motion_metrics)
        if not motion_metrics["motion_detected"]:
            raise RuntimeError(
                "The model output did not show measurable frame-to-frame motion; "
                "the benchmark will not label a still clip as a successful animation."
            )

        output_dir = Path(tempfile.mkdtemp(prefix="vace-benchmark-", dir=GRADIO_TEMP_DIR))
        video_path = output_dir / "vace-reference-motion.mp4"
        export_to_video(frames, str(video_path), fps=OUTPUT_FPS)
        if not video_path.is_file() or video_path.stat().st_size <= 0:
            raise RuntimeError("Video encoder did not create a non-empty MP4.")
        # Prepare an owned RGB copy for the next scene's reference input.
        # This is a handoff artifact only; the next scene is not generated here.
        next_scene_reference = make_next_scene_reference(
            [np.asarray(frame) for frame in frames]
        )
        metrics["status"] = "motion_clip_created"
        metrics["next_scene_reference_ready"] = True
        metrics["output_size_bytes"] = video_path.stat().st_size
        return str(video_path), Image.fromarray(next_scene_reference), metrics
    except gr.Error:
        raise
    except Exception as error:
        raise gr.Error(
            "VACE benchmark failed. Check the Space logs for the technical error; "
            "do not enable the production generation queue."
        ) from error


def generate_two_scene_motion(reference_image, prompt_one, prompt_two, base_seed):
    """Run two sequential GPU-leased scenes; return separate clips for inspection."""
    if not isinstance(reference_image, Image.Image):
        raise gr.Error("Upload one reference image first.")
    if reference_image.width < 64 or reference_image.height < 64:
        raise gr.Error("The reference image must be at least 64 × 64 pixels.")
    if reference_image.width * reference_image.height > MAX_IMAGE_PIXELS:
        raise gr.Error("The reference image is too large. Use an image up to 4 megapixels.")
    try:
        seed = validate_scene_seed(base_seed)
    except ValueError as error:
        raise gr.Error(str(error)) from error

    def infer_scene(reference, scene_prompt, scene_index, scene_seed):
        # _run_vace is decorated with @spaces.GPU; each call gets its own lease.
        return _run_vace(_to_pil(reference), scene_prompt, scene_seed)

    def validate_motion(frames):
        pil_frames = [_to_pil(frame) for frame in frames]
        return measure_frame_motion([np.asarray(frame) for frame in pil_frames])

    def encode_clip(frames, scene_index):
        pil_frames = [_to_pil(frame) for frame in frames]
        output_dir = Path(tempfile.mkdtemp(prefix=f"vace-scene-{scene_index}-", dir=GRADIO_TEMP_DIR))
        video_path = output_dir / f"scene-{scene_index}.mp4"
        export_to_video(pil_frames, str(video_path), fps=OUTPUT_FPS)
        if not video_path.is_file() or video_path.stat().st_size <= 0:
            raise RuntimeError(f"Scene {scene_index} encoder did not create a non-empty MP4.")
        return str(video_path)

    try:
        results = run_vace_two_scene_sequence(
            reference_image.convert("RGB"),
            [prompt_one, prompt_two],
            infer_scene=infer_scene,
            encode_clip=encode_clip,
            validate_motion=validate_motion,
            base_seed=int(seed),
        )
        summary = {
            "status": "two_scene_motion_clips_created",
            "scenes": [
                {"scene_index": item["scene_index"], "scene_seed": item["scene_seed"],
                 "clip_path": item["clip_path"], "metrics": item["metrics"]}
                for item in results
            ],
            "final_frame_handoff_ready": len(results) == 2,
            "combined_mp4_created": False,
            "note": "Two separate clips are produced. Final concatenation is not implemented in this benchmark."
        }
        return results[0]["clip_path"], results[1]["clip_path"], Image.fromarray(
            results[-1]["next_scene_reference"]
        ), summary
    except gr.Error:
        raise
    except Exception as error:
        raise gr.Error(
            "Two-scene VACE benchmark failed. Check Space logs; production generation remains disabled."
        ) from error


with gr.Blocks(title="VACE 1.3B Reference-to-Video Benchmark", delete_cache=(60, 600)) as demo:
    gr.Markdown(
        "# VACE 1.3B — Reference-to-Video Benchmark\n"
        "A short, silent motion test. Use a non-sensitive test image only. "
        "This is not the production AI Animation Studio generator."
    )
    with gr.Row():
        reference = gr.Image(type="pil", label="Reference image")
        prompt = gr.Textbox(
            label="Motion prompt (English recommended for this benchmark)",
            lines=5,
            max_lines=8,
            max_length=MAX_PROMPT_CHARS,
            placeholder="A white pigeon gently turns its head, blinks, and takes two natural steps. The camera slowly pushes in.",
        )
    seed = gr.Number(value=20261209, precision=0, label="Scene seed (reproducible)")
    run_button = gr.Button("Generate short motion test", variant="primary")
    video = gr.Video(label="Generated motion clip")
    final_frame = gr.Image(label="Extracted final frame")
    metrics = gr.JSON(label="Measured benchmark metrics")
    gr.Markdown("## Sequential two-scene test\nEach scene makes a separate ZeroGPU call and may wait in the queue twice. This produces two clips, not a combined final film.")
    with gr.Row():
        prompt_two = gr.Textbox(label="Scene 2 prompt", lines=4, max_lines=6,
            max_length=MAX_PROMPT_CHARS,
            placeholder="The same white pigeon continues walking forward; preserve its appearance and courtyard.")
    two_scene_button = gr.Button("Run two-scene continuity test", variant="secondary")
    scene_one_video = gr.Video(label="Scene 1 clip")
    scene_two_video = gr.Video(label="Scene 2 clip")
    scene_two_final_frame = gr.Image(label="Scene 2 final frame")
    two_scene_metrics = gr.JSON(label="Two-scene benchmark metrics")
    two_scene_button.click(
        fn=generate_two_scene_motion,
        inputs=[reference, prompt, prompt_two, seed],
        outputs=[scene_one_video, scene_two_video, scene_two_final_frame, two_scene_metrics],
        api_name="generate_two_scene",
        concurrency_limit=1,
    )
    run_button.click(
        fn=generate_motion,
        inputs=[reference, prompt, seed],
        outputs=[video, final_frame, metrics],
        api_name="generate",
        concurrency_limit=1,
    )

demo.queue(default_concurrency_limit=1, max_size=1).launch(max_file_size="8mb")
