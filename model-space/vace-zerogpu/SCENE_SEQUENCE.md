# Two-scene orchestration contract

The CPU-testable `scene_sequence.py` module coordinates a bounded sequence of
one or two generated scenes. It injects a scene-generation callback, validates
each result, extracts an owned RGB copy of the clip's final frame, and passes
that frame as the next scene's reference.

## Contract

`generate_scene(reference_image, prompt, scene_index)` returns:

1. decoded frames for that scene,
2. a non-empty MP4 path,
3. a metrics dictionary.

The orchestrator rejects empty prompts, more than two scenes by default,
missing clip paths, invalid frame sequences, and missing metrics.

## Important limitation

Passing the previous final frame provides visual continuity input; it does
**not** prove semantic character identity, consistent clothing, or correct
dialogue/lip-sync. Those require separate model-output evaluation. The module
uses an injected callback, so its tests run on CPU without loading model
weights or consuming ZeroGPU time.

The current Gradio app is still a single-scene benchmark until this contract
is wired into its UI and the real GPU Space is successfully exercised.
