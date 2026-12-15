import { randomUUID } from 'node:crypto';
import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { getStorage } from 'firebase-admin/storage';
import { createScenePlan } from '../../lib/scene-planner.js';

const execFile = promisify(execFileCallback);
const MAX_PROVIDER_RESPONSE_BYTES = 2_000_000_000;

function providerError(message, code, retryable = false) {
  return Object.assign(new Error(message), { code, retryable });
}

function safeBaseUrl(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new Error('VIDEO_PROVIDER_BASE_URL must use HTTP or HTTPS.');
  }
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('Use HTTPS for a remote video provider endpoint.');
  }
  return url.toString().replace(/\/+$/, '');
}

function dimensions(aspectRatio) {
  return aspectRatio === '16:9'
    ? { width: 1280, height: 704, size: '1280x704' }
    : { width: 704, height: 1280, size: '704x1280' };
}

async function responseJson(response, label) {
  if (!response.ok) {
    const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    throw providerError(label + ' returned HTTP ' + response.status, 'VIDEO_PROVIDER_HTTP_' + response.status, retryable);
  }
  try {
    return await response.json();
  } catch {
    throw providerError(label + ' returned invalid JSON.', 'VIDEO_PROVIDER_INVALID_JSON');
  }
}

async function generateProviderClip({ baseUrl, apiKey, model, prompt, seconds, size, fps, steps, pollMs, maxWaitMs, signal }) {
  const form = new FormData();
  form.set('prompt', prompt);
  form.set('model', model);
  form.set('seconds', String(seconds));
  form.set('size', size);
  form.set('fps', String(fps));
  form.set('num_inference_steps', String(steps));

  const headers = { Accept: 'application/json' };
  if (apiKey) headers.Authorization = 'Bearer ' + apiKey;

  const createdResponse = await fetch(baseUrl + '/v1/videos', {
    method: 'POST',
    headers,
    body: form,
    signal
  });
  const created = await responseJson(createdResponse, 'Video provider create request');
  if (typeof created.id !== 'string' || !created.id || created.id.length > 256) {
    throw providerError('Video provider did not return a valid job ID.', 'VIDEO_PROVIDER_BAD_JOB_ID');
  }

  const deadline = Date.now() + maxWaitMs;
  let job;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw signal.reason || new Error('Generation cancelled.');
    const statusResponse = await fetch(baseUrl + '/v1/videos/' + encodeURIComponent(created.id), {
      headers: apiKey ? { Authorization: 'Bearer ' + apiKey } : {},
      signal
    });
    job = await responseJson(statusResponse, 'Video provider status request');
    if (job.status === 'completed') break;
    if (job.status === 'failed' || job.status === 'cancelled') {
      throw providerError('Video provider job ' + job.status + '.', 'VIDEO_PROVIDER_JOB_FAILED');
    }
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, pollMs);
      if (signal) {
        const abort = () => {
          clearTimeout(timer);
          reject(signal.reason || new Error('Generation cancelled.'));
        };
        signal.addEventListener('abort', abort, { once: true });
      }
    });
  }
  if (job?.status !== 'completed') {
    throw providerError('Video provider generation timed out; the job can be retried.', 'VIDEO_PROVIDER_TIMEOUT', true);
  }

  const contentResponse = await fetch(baseUrl + '/v1/videos/' + encodeURIComponent(created.id) + '/content', {
    headers: apiKey ? { Authorization: 'Bearer ' + apiKey } : {},
    signal
  });
  if (!contentResponse.ok) {
    const retryable = contentResponse.status === 408 || contentResponse.status === 429 || contentResponse.status >= 500;
    throw providerError('Video provider download returned HTTP ' + contentResponse.status, 'VIDEO_PROVIDER_DOWNLOAD_' + contentResponse.status, retryable);
  }
  const contentType = (contentResponse.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('video/mp4') && !contentType.includes('application/octet-stream')) {
    throw providerError('Video provider did not return an MP4 file.', 'VIDEO_PROVIDER_NOT_MP4');
  }
  const bytes = Buffer.from(await contentResponse.arrayBuffer());
  if (bytes.length < 1024 || bytes.length > MAX_PROVIDER_RESPONSE_BYTES
    || bytes.subarray(4, 8).toString('ascii') !== 'ftyp') {
    throw providerError('Video provider returned invalid or oversized MP4 bytes.', 'VIDEO_PROVIDER_INVALID_MP4');
  }
  return bytes;
}

async function probeVideo(ffprobePath, filePath) {
  const { stdout } = await execFile(ffprobePath, [
    '-v', 'error',
    '-show_entries', 'format=duration,size:stream=codec_type,width,height',
    '-of', 'json',
    filePath
  ], { timeout: 60_000, maxBuffer: 1024 * 1024 });
  const parsed = JSON.parse(stdout);
  const video = (parsed.streams || []).find((stream) => stream.codec_type === 'video');
  const durationSeconds = Number(parsed.format?.duration);
  const sizeBytes = Number(parsed.format?.size);
  if (!video || !Number.isFinite(durationSeconds) || durationSeconds <= 0
    || !Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    throw providerError('ffprobe could not verify the generated MP4.', 'VIDEO_PROBE_FAILED');
  }
  return { durationSeconds, sizeBytes, width: Number(video.width), height: Number(video.height) };
}

export async function createVideoAdapter({ env = process.env }) {
  const baseUrl = safeBaseUrl(env.VIDEO_PROVIDER_BASE_URL || '');
  const bucketName = env.FIREBASE_STORAGE_BUCKET;
  if (!bucketName) throw new Error('FIREBASE_STORAGE_BUCKET is required by the Wan video adapter.');

  const bucket = getStorage().bucket(bucketName);
  const apiKey = env.VIDEO_PROVIDER_API_KEY || '';
  const model = env.VIDEO_PROVIDER_MODEL || 'Wan-AI/Wan2.2-TI2V-5B-Diffusers';
  const ffmpegPath = env.FFMPEG_PATH || 'ffmpeg';
  const ffprobePath = env.FFPROBE_PATH || 'ffprobe';
  const fps = Math.max(8, Math.min(24, Number(env.VIDEO_PROVIDER_FPS || 16)));
  const steps = Math.max(10, Math.min(80, Number(env.VIDEO_PROVIDER_STEPS || 40)));
  const pollMs = Math.max(1000, Math.min(15000, Number(env.VIDEO_PROVIDER_POLL_MS || 3000)));
  const maxWaitMs = Math.max(60_000, Math.min(3_600_000, Number(env.VIDEO_PROVIDER_MAX_WAIT_MS || 1_800_000)));

  return {
    available: true,

    async generate({ uid, jobId, request, signal }) {
      if (request.mode === 'photo-story') {
        throw providerError('Photo-story generation is not enabled in this first Wan adapter.', 'PHOTO_STORY_NOT_SUPPORTED');
      }
      const plan = createScenePlan({
        mode: request.mode,
        prompt: request.prompt,
        story: request.story,
        title: request.title,
        style: request.style,
        aspectRatio: request.aspectRatio,
        durationSeconds: request.durationSeconds,
        voiceDirection: request.voiceDirection,
        music: request.music,
        lipSync: request.lipSync,
        characterContinuity: request.characterContinuity
      });
      if (!plan.scenes.length || plan.remainingDurationSeconds > 0) {
        throw providerError('The story is too short for the selected duration. Add more story actions or dialogue before generating.', 'STORY_NEEDS_EXPANSION');
      }

      const tempDir = await mkdtemp(path.join(os.tmpdir(), 'india-ai-wan-'));
      try {
        const ratio = dimensions(request.aspectRatio);
        const clipPaths = [];
        for (const scene of plan.scenes) {
          if (signal?.aborted) throw signal.reason || new Error('Generation cancelled.');
          const clip = await generateProviderClip({
            baseUrl,
            apiKey,
            model,
            prompt: scene.visualPrompt + ' ' + scene.continuityNotes,
            seconds: scene.durationSeconds,
            size: ratio.size,
            fps,
            steps,
            pollMs,
            maxWaitMs,
            signal
          });
          const clipPath = path.join(tempDir, scene.sceneId + '.mp4');
          await writeFile(clipPath, clip, { flag: 'wx' });
          clipPaths.push(clipPath);
        }

        const concatPath = path.join(tempDir, 'clips.txt');
        const concatText = clipPaths.map((clipPath) => "file '" + clipPath.replace(/'/g, "'\\''") + "'").join('\n') + '\n';
        await writeFile(concatPath, concatText, 'utf8');
        const finalPath = path.join(tempDir, 'final.mp4');
        await execFile(ffmpegPath, [
          '-hide_banner', '-loglevel', 'error', '-y',
          '-f', 'concat', '-safe', '0', '-i', concatPath,
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
          '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart',
          finalPath
        ], { timeout: maxWaitMs, maxBuffer: 4 * 1024 * 1024 });

        const metadata = await probeVideo(ffprobePath, finalPath);
        const expectedRatio = request.aspectRatio === '16:9' ? 16 / 9 : 9 / 16;
        if (Math.abs(metadata.width / metadata.height - expectedRatio) > 0.04
          || metadata.durationSeconds > Number(request.durationSeconds) + 2
          || metadata.durationSeconds < plan.plannedDurationSeconds * 0.75) {
          throw providerError('The assembled MP4 does not match the requested duration or aspect ratio.', 'VIDEO_OUTPUT_MISMATCH');
        }

        const assetId = randomUUID();
        const storagePath = 'users/' + uid + '/jobs/' + jobId + '/final.mp4';
        const file = bucket.file(storagePath);
        await file.save(await readFile(finalPath), {
          resumable: true,
          validation: 'crc32c',
          metadata: {
            contentType: 'video/mp4',
            cacheControl: 'private, no-store, max-age=0',
            metadata: { uid, jobId, assetId, kind: 'generated-video', model }
          }
        });
        return {
          output: {
            assetId,
            storagePath,
            mimeType: 'video/mp4',
            durationSeconds: metadata.durationSeconds,
            width: metadata.width,
            height: metadata.height,
            sizeBytes: metadata.sizeBytes
          }
        };
      } finally {
        await rm(tempDir, { recursive: true, force: true });
      }
    },

    async verifyOutput({ uid, jobId, output }) {
      const [bucketMetadata] = await bucket.getMetadata();
      const iam = bucketMetadata?.iamConfiguration || {};
      if (iam.uniformBucketLevelAccess?.enabled !== true || iam.publicAccessPrevention !== 'enforced') {
        throw providerError('Storage bucket must enforce Uniform Bucket-Level Access and Public Access Prevention.', 'PRIVATE_STORAGE_NOT_ENFORCED');
      }
      const file = bucket.file(output.storagePath);
      const [metadata] = await file.getMetadata();
      const custom = metadata.metadata || {};
      const acl = Array.isArray(metadata.acl) ? metadata.acl : [];
      const publicAcl = acl.some((entry) => ['allUsers', 'allAuthenticatedUsers'].includes(entry.entity));
      return metadata.contentType === 'video/mp4'
        && Number(metadata.size) === output.sizeBytes
        && custom.uid === uid
        && custom.jobId === jobId
        && custom.assetId === output.assetId
        && !custom.firebaseStorageDownloadTokens
        && !publicAcl;
    }
  };
}
