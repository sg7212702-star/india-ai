# ZeroGPU-safe two-scene integration

## Why this boundary matters

The two-scene orchestrator must not call the Diffusers pipeline directly from an
ordinary Gradio handler. On ZeroGPU, every model inference must run inside a
function decorated with `@spaces.GPU`. CPU work such as frame validation and
MP4 encoding should happen after that function returns.

## Required callback contract

`run_vace_two_scene_sequence` accepts `infer_scene(reference, prompt,
scene_index, scene_seed)`. In the deployed Space, pass the GPU-decorated
function as this callback:

```python
@spaces.GPU(duration=240)
def infer_scene(reference, prompt, scene_index, scene_seed):
    generator = torch.Generator(device="cuda").manual_seed(scene_seed)
    result = pipe(
        prompt=prompt,
        reference_images=[reference],
        height=OUTPUT_HEIGHT,
        width=OUTPUT_WIDTH,
        num_frames=OUTPUT_FRAMES,
        num_inference_steps=INFERENCE_STEPS,
        guidance_scale=5.0,
        generator=generator,
    )
    return list(result.frames[0]), {
        "scene_index": scene_index,
        "scene_seed": scene_seed,
        "frame_count": len(result.frames[0]),
    }
```

Then call the orchestrator from the ordinary Gradio handler with that function.
The runner calls it sequentially, once per scene. Each call therefore requests
its own ZeroGPU lease; Scene 2 is not invoked until Scene 1's lease has ended.

## Quota and runtime warning

Two scenes mean two separate GPU function invocations and may incur two queue
waits. A 240-second function duration is a per-call ceiling, not a guarantee
that a scene finishes within the free account's daily GPU allowance. Measure
actual inference duration and VRAM on the hosted Space before enabling this
workflow for users. Do not expose it as production generation yet.

The current benchmark UI in `app.py` still exposes one-scene generation only.
This document and the CPU-tested runner establish the correct integration
boundary; deployment wiring and a real GPU run remain separate acceptance steps.
