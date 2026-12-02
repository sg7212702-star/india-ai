# Motion-model and free-compute readiness (2 December 2026)

This is a decision record, not a deployed provider. The generation queue must remain disabled until a real model adapter, private asset transfer, private output storage, and an end-to-end smoke test are present.

## First prototype candidate: Wan2.1-VACE-1.3B

Why it is the first candidate to benchmark:

- The official VACE project describes reference-to-video (R2V), video-to-video, and masked video editing. R2V accepts reference images and a prompt.
- The official VACE model table lists Wan2.1-VACE-1.3B at approximately 81 x 480 x 832 and Apache-2.0.
- The official Wan2.1 repository documents a separate T2V-1.3B model at 8.19 GB VRAM and about four minutes for a five-second 480p clip on an RTX 4090. **That measurement is for T2V-1.3B, not VACE-1.3B and not an image-to-video benchmark. Do not reuse it as a VACE requirement.**
- The VACE 1.3B model's minimum VRAM and generation time are not stated in the official material reviewed here. They must be measured on the actual host before enabling the adapter.

Official references:
- VACE overview, model table, R2V description and Apache-2.0 listing: https://github.com/ali-vilab/VACE
- Wan2.1 official model overview and T2V-1.3B benchmark (different task/model): https://github.com/Wan-Video/Wan2.1
- Wan2.1 VACE 1.3B Diffusers model: https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B-diffusers
- Current Diffusers VACE pipeline API: https://github.com/huggingface/diffusers/blob/main/src/diffusers/pipelines/wan/pipeline_wan_vace.py

## Executable ZeroGPU benchmark template

The repository now includes `model-space/vace-zerogpu/`, a Gradio Space template using the Diffusers `WanVACEPipeline` and `reference_images` input. It is a benchmark tool, **not a production adapter**.

- The model revision is mandatory and must be supplied as an exact 40-character `MODEL_REVISION` Space variable. Mutable `main` is not accepted.
- The first benchmark is intentionally small: 832 x 480, 41 frames (about 2.56 seconds at 16 fps), 20 inference steps, one reference image, and one request at a time.
- A single GPU function has a 240-second ceiling. It reports the actual GPU name, total VRAM, peak allocated/reserved VRAM, wall time, frame count, output dimensions, duration and file size.
- It returns the actual generated MP4 and its final frame. It does not generate Hindi speech, lip-sync or background music.
- The benchmark defaults to the verified model revision `72ff8bd56b6b08396fcab29d552845c6db9bfb57`.
- The Diffusers repository snapshot is approximately 19 GB. The default Space disk is 50 GB and ephemeral, so cold-start downloads and temporary output cleanup must be included in the feasibility assessment.
- CI checks Python syntax only. It does not download model weights, allocate a GPU or claim the benchmark has run.

Deployment instructions and privacy warnings are in [model-space/vace-zerogpu/README.md](../model-space/vace-zerogpu/README.md). Use a synthetic or non-sensitive image only; the public Space is not private customer storage.

## Free compute: prototype only, not a production SLA

### Hugging Face ZeroGPU

The current official documentation states:
- shared RTX Pro 6000 Blackwell allocation: 48 GB VRAM for `large`, 96 GB for `xlarge`;
- ZeroGPU Spaces are Gradio-only;
- eligible free personal accounts in good standing (verified email, account older than 30 days) can host up to two ZeroGPU Spaces;
- daily GPU quota: 2 minutes unauthenticated, 5 minutes for a free account; queue priority is low/medium and quota resets 24 hours after first use;
- `xlarge` consumes twice the daily quota and can have longer queues.

Important distinction: the current Hugging Face documentation says ordinary CPU Basic Gradio/Docker Spaces require a subscription; the free personal-account allowance is specifically for eligible ZeroGPU Spaces. Select ZeroGPU hardware in Space settings rather than assuming a normal free CPU Gradio Space can host this model.

This is useful for one controlled benchmark or a public demo. It is **not** a guaranteed multi-user backend: the quota is account-based, shared compute is queued, and the app's own per-user limit of two generations does not create additional upstream GPU capacity. A backend that authenticates every call with one server-held Hugging Face token would make all users share that account's small quota. Never expose a token in browser code.

Official references:
- ZeroGPU quotas, hardware, Gradio-only compatibility and hosting limits: https://huggingface.co/docs/hub/spaces-zerogpu
- Space API endpoints and authenticated quota consumption: https://huggingface.co/docs/hub/spaces-api-endpoints
- Space hardware and CPU Basic subscription distinction: https://huggingface.co/docs/huggingface_hub/guides/manage-spaces

### Google Colab and Kaggle

Use these for manual experiments, not as an always-on worker:
- Colab's free GPU availability, runtime lifetime and usage limits are dynamic and not guaranteed: https://research.google.com/colaboratory/faq.html
- Kaggle Notebooks are interactive notebook sessions with account quotas and session limits, not a persistent public inference service: https://www.kaggle.com/docs/notebooks

## Required first benchmark before writing/enabling the adapter

Run one short, non-user-facing test with Wan2.1-VACE-1.3B:

1. Use a non-sensitive test image and one short visual prompt. English is recommended for the first test; Hindi TTS is a separate pipeline.
2. Record the actual GPU model, peak VRAM, GPU-call wall time, queue wait, model download size, and output file size.
3. Verify that the result is a genuine MP4 with moving frames (not a still-image slideshow).
4. Extract and inspect the last frame, then use it as the next clip's reference.
5. Repeat once to test whether the same reference character remains recognizable.
6. Record failures and quota consumption. Do not promise two user generations per day until measured capacity supports it.

## Product gates

Keep `GENERATION_QUEUE_ENABLED=false` until all of these are true:

- a real, pinned model/runtime adapter is installed and passes the benchmark above;
- private reference-photo transfer from browser-local storage to job storage is implemented;
- the worker can retrieve the reference image without public URLs;
- every scene returns a real motion clip and extracted final frame;
- Hindi TTS and requested lip-sync are generated and verified;
- FFmpeg and ffprobe are installed on the worker host and the assembly smoke test uses real media files;
- final MP4 is uploaded to private storage and verified before the job is marked complete.

The five-minute project limit is an assembly target, not a promise that the free GPU tier can generate five minutes of motion. At roughly five-second clip granularity, a five-minute project may require about 60 separate clips, so capacity must be measured before exposing that duration to users.
