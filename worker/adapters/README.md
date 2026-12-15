# Real video generation adapter (Wan 2.2 + vLLM-Omni)

This repository now includes a real asynchronous video-provider adapter. It connects the existing Firestore worker to a separately hosted **vLLM-Omni** server running a Wan video model.

## Important: this is not free GPU hosting

Wan model weights are open source, but inference still requires a GPU host. The Wan 2.2 TI2V-5B model's official guidance calls for a GPU with at least 24 GB VRAM for its 720p profile. This repository does not provision that GPU. Do not advertise unlimited/free generation until a genuinely free and available GPU host has been verified.

## Provider server

A compatible vLLM-Omni server exposes:

- \`POST /v1/videos\` to create an asynchronous clip job
- \`GET /v1/videos/{id}\` to poll status
- \`GET /v1/videos/{id}/content\` to download MP4

Example model startup (run on a GPU host with a compatible vLLM-Omni build):

\`\`\`bash
vllm serve Wan-AI/Wan2.2-TI2V-5B-Diffusers --omni --port 8091
\`\`\`

The provider URL must be reachable from the worker host. Use HTTPS for remote endpoints and protect the endpoint with an API key or private network access.

## Worker environment

Set these on the **worker host only**, never in browser JavaScript:

\`\`\`env
VIDEO_ADAPTER_MODULE=./worker/adapters/wan-vllm-omni.js
VIDEO_PROVIDER_BASE_URL=https://YOUR_PRIVATE_GPU_ENDPOINT
VIDEO_PROVIDER_API_KEY=
VIDEO_PROVIDER_MODEL=Wan-AI/Wan2.2-TI2V-5B-Diffusers
VIDEO_PROVIDER_FPS=16
VIDEO_PROVIDER_STEPS=40
VIDEO_PROVIDER_POLL_MS=3000
VIDEO_PROVIDER_MAX_WAIT_MS=1800000
FFMPEG_PATH=ffmpeg
FFPROBE_PATH=ffprobe
GENERATION_QUEUE_ENABLED=false
\`\`\`

Install FFmpeg (including ffprobe) on the worker host. The worker also needs Firebase Admin credentials and \`FIREBASE_STORAGE_BUCKET\`.

## Current scope and honest limitations

- The adapter turns a prompt/story into scene prompts using the existing scene planner.
- It generates each scene through the real vLLM-Omni video API, then joins the clips with FFmpeg.
- It probes the final MP4 and uploads it to the user's deterministic private Storage path.
- It refuses to complete a job unless the stored object is verified as private and matches the output metadata.
- This first adapter is silent video only. Hindi TTS, dialogue timing, lip-sync, music/SFX mixing, and reference-photo conditioning are not implemented by this adapter yet.
- The current API accepts 30–300 second project durations. The scene planner rejects stories that do not contain enough content for the selected duration; it will not invent filler.
- Keep \`GENERATION_QUEUE_ENABLED=false\` until a real GPU server is deployed, FFmpeg is installed, the bucket privacy controls are enforced, and an end-to-end smoke test passes.

## Smoke-test order

1. Start the vLLM-Omni Wan server and verify its \`/v1/videos\` API independently.
2. Configure the worker environment and start \`npm run worker\`.
3. Submit one short story as an authenticated user.
4. Confirm every provider scene completes, the assembled MP4 passes ffprobe, and the private object is verified.
5. Test owner-only download and a second user's denied download.
6. Only then enable \`GENERATION_QUEUE_ENABLED=true\` on the API server.
