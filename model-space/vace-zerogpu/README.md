---
title: VACE 1.3B Reference-to-Video Benchmark
emoji: 🎬
colorFrom: purple
colorTo: blue
sdk: gradio
app_file: app.py
pinned: false
---

# VACE 1.3B ZeroGPU benchmark

This is a **benchmark Space template**, not a production video-generation service. It runs one short reference-conditioned motion test and reports the actual GPU memory and elapsed-time measurements.

## Model and task

- Model: `Wan-AI/Wan2.1-VACE-1.3B-diffusers`
- Model license: Apache-2.0
- Task: reference-image-conditioned motion generation
- Test size: 832 × 480, 41 frames, 16 fps (about 2.56 seconds)
- Test steps: 20
- Output: silent MP4 plus its extracted final frame
- One request at a time
- Upload limit: 8 MB per image; images over 4 megapixels are rejected
- Gradio temporary outputs are cleaned after 10 minutes

The official VACE project describes reference-to-video (R2V). The current Diffusers `WanVACEPipeline` accepts `reference_images`; this template uses that parameter rather than assuming an `image=` argument.

## Create the Space

1. Create a new **Gradio Space** in your Hugging Face account.
2. In Space Settings, select **ZeroGPU** hardware (the normal CPU Basic Gradio/Docker Space is not the same free allowance).
3. Copy `app.py`, `requirements.txt`, and this README to the Space root.
4. The template defaults to the verified model revision `72ff8bd56b6b08396fcab29d552845c6db9bfb57`. You can override it with a different exact 40-character SHA using Space Settings → Variables → `MODEL_REVISION`.
5. Wait for the Space to build and load the model. Use a non-sensitive test image and an English visual prompt for the first benchmark.

No Hugging Face token is required for this public model. Do not put tokens or other secrets in this repository or browser code.

## Free ZeroGPU limits

Hugging Face's current documentation says eligible free personal accounts (verified email, account older than 30 days, in good standing) may host up to two ZeroGPU Spaces. The default `large` allocation has 48 GB VRAM. A free account has 5 minutes of daily GPU quota; unauthenticated use has 2 minutes. Quota resets 24 hours after first GPU use, and queue priority is not guaranteed. `xlarge` uses twice the quota.

A single 240-second GPU function can consume most of a free account's daily allowance. The Space serializes requests; it is for a controlled benchmark, not a multi-user service or an availability promise. Do not route every AI Animation Studio user through one owner's Hugging Face token.

## What the benchmark records

- Model ID and pinned revision
- GPU name and total VRAM
- Peak allocated and reserved VRAM
- Generation wall-clock seconds
- PyTorch and Diffusers versions
- Frame count, output duration, dimensions, FPS, and file size

The 240-second ZeroGPU function limit is intentional. If the model cannot complete within it, treat that as a failed zero-budget feasibility test. Do not silently lower quality or substitute still images.

## Privacy and limitations

This Space is public unless you change its visibility. Uploaded images are processed by the Space and generated outputs are returned through Gradio's temporary file handling. The app limits uploads to 8 MB and expires its temporary output cache after 10 minutes; download the result promptly. **Only use synthetic, public-domain, or otherwise non-sensitive test images. Do not upload customer photos or private character references.** The Space's default disk is ephemeral; it is not the Studio's private asset store.

This benchmark does not provide Hindi TTS, lip-sync, background music, multi-scene continuity, private user storage, MP4 delivery to the Studio, or the Studio's two-generation quota. It does not prove that 30-second or five-minute stories are affordable on the free tier.

After a successful test, record the metrics and inspect the moving frames and final frame. Only then design a production adapter and private asset-transfer path.
