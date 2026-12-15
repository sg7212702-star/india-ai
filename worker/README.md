# Generation worker

The worker is a separate Node.js process. It polls Firestore, transactionally claims one job, renews its lease while a provider is running, validates the final MP4 metadata, and completes or fails the job.

## Real provider adapter

The first real adapter is \`worker/adapters/wan-vllm-omni.js\`. It connects to a separately hosted vLLM-Omni server running Wan 2.2, generates one MP4 per planned scene, joins the clips with FFmpeg, probes the final MP4, and uploads it to private Firebase Storage.

Read [the Wan adapter setup guide](./adapters/README.md) for the GPU host, environment variables, and smoke-test steps.

## Safety gates

- The worker refuses to start without a configured, available adapter.
- The API generation queue remains disabled by default.
- Do not enable the queue until a real GPU endpoint is deployed and tested.
- The Storage bucket must enforce Uniform Bucket-Level Access and Public Access Prevention.
- The first adapter creates silent video only. Hindi TTS, lip-sync, music/SFX, and reference-image conditioning remain future pipeline work.
- Open model weights do not provide free GPU compute. Do not promise free or unlimited generation without a verified no-cost GPU host.

## Worker environment

Set Firebase Admin credentials, \`FIREBASE_STORAGE_BUCKET\`, the adapter settings in the guide, and the worker controls below on the worker host:

- \`WORKER_ID\`
- \`WORKER_LEASE_MS\` (default 120000)
- \`WORKER_POLL_INTERVAL_MS\` (default 5000)
- \`WORKER_MAX_ATTEMPTS\` (default 3)
- \`WORKER_BATCH_SIZE\` (default 1)

Run with \`npm run worker\`. The worker host must be able to reach Firestore, the video provider, and Firebase Storage.
