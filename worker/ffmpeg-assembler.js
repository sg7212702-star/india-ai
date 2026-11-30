import { spawn as nodeSpawn } from "node:child_process";
import { lstat, mkdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { assertRenderManifestForWorker } from "../lib/render-manifest.js";

const MAX_OUTPUT_BYTES = 2_000_000_000;
const MAX_DIMENSION = 4096;
const MIN_DIMENSION = 256;
const DEFAULT_FPS = 24;

function assemblyError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== "" && relative !== ".."
    && !relative.startsWith(".." + path.sep)
    && !path.isAbsolute(relative);
}

function resolveWorkspacePath(workspaceDir, candidate, fieldName) {
  if (typeof candidate !== "string" || !candidate.trim()) {
    throw assemblyError("ASSEMBLY_PATH_INVALID", fieldName + " must be a non-empty relative path.");
  }
  if (path.isAbsolute(candidate) || candidate.split(/[\\/]+/u).includes("..")) {
    throw assemblyError("ASSEMBLY_PATH_INVALID", fieldName + " must stay inside the job workspace.");
  }
  const root = path.resolve(workspaceDir);
  const resolved = path.resolve(root, candidate);
  if (!isInside(root, resolved)) {
    throw assemblyError("ASSEMBLY_PATH_INVALID", fieldName + " must stay inside the job workspace.");
  }
  return resolved;
}

function validateOutputDimensions(aspectRatio, width, height) {
  const outputWidth = Number(width ?? (aspectRatio === "16:9" ? 1280 : 576));
  const outputHeight = Number(height ?? (aspectRatio === "16:9" ? 720 : 1024));
  if (!Number.isInteger(outputWidth) || !Number.isInteger(outputHeight)
    || outputWidth < MIN_DIMENSION || outputHeight < MIN_DIMENSION
    || outputWidth > MAX_DIMENSION || outputHeight > MAX_DIMENSION
    || outputWidth % 2 !== 0 || outputHeight % 2 !== 0) {
    throw assemblyError("ASSEMBLY_DIMENSIONS_INVALID", "Output dimensions must be even integers between 256 and 4096.");
  }
  const expectedRatio = aspectRatio === "16:9" ? 16 / 9 : 9 / 16;
  if (Math.abs(outputWidth / outputHeight - expectedRatio) > 0.002) {
    throw assemblyError("ASSEMBLY_DIMENSIONS_INVALID", "Output dimensions do not match the requested aspect ratio.");
  }
  return { width: outputWidth, height: outputHeight };
}

function cleanDuration(value) {
  const duration = Number(value);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 300) {
    throw assemblyError("ASSEMBLY_DURATION_INVALID", "The planned MP4 duration must be between 0 and 300 seconds.");
  }
  return Number(duration.toFixed(3));
}

export function buildFfmpegAssemblyPlan({
  manifest,
  sceneArtifacts,
  audioTracks = {},
  workspaceDir,
  outputPath = "assembled/final.mp4",
  width,
  height,
  fps = DEFAULT_FPS
} = {}) {
  assertRenderManifestForWorker(manifest);
  if (typeof workspaceDir !== "string" || !workspaceDir.trim()) {
    throw assemblyError("ASSEMBLY_WORKSPACE_REQUIRED", "A job-local workspace directory is required.");
  }
  if (!Array.isArray(sceneArtifacts) || sceneArtifacts.length !== manifest.scenes.length) {
    throw assemblyError("ASSEMBLY_SCENE_ARTIFACTS_MISSING", "Every planned scene must have exactly one completed motion clip and final frame.");
  }
  if (!Number.isInteger(fps) || fps < 12 || fps > 60) {
    throw assemblyError("ASSEMBLY_FPS_INVALID", "Frame rate must be an integer between 12 and 60.");
  }

  const durationSeconds = cleanDuration(manifest.project.plannedDurationSeconds);
  const aspectRatio = manifest.project.aspectRatio;
  if (aspectRatio !== "9:16" && aspectRatio !== "16:9") {
    throw assemblyError("ASSEMBLY_ASPECT_RATIO_INVALID", "The manifest aspect ratio must be 9:16 or 16:9.");
  }
  const dimensions = validateOutputDimensions(aspectRatio, width, height);
  const root = path.resolve(workspaceDir);
  const output = resolveWorkspacePath(root, outputPath, "outputPath");
  const normalizedScenes = [];

  for (let index = 0; index < manifest.scenes.length; index += 1) {
    const scene = manifest.scenes[index];
    const artifact = sceneArtifacts[index];
    if (!artifact || artifact.sceneId !== scene.sceneId) {
      throw assemblyError("ASSEMBLY_SCENE_ORDER_INVALID", "Scene clips must match the manifest order exactly.");
    }
    if (!Array.isArray(scene.requiredArtifacts)
      || !scene.requiredArtifacts.includes("motion_video")
      || !scene.requiredArtifacts.includes("final_frame")) {
      throw assemblyError("ASSEMBLY_SCENE_ARTIFACTS_INVALID", "A scene is missing its required motion-video or final-frame declaration.");
    }
    const videoPath = resolveWorkspacePath(root, artifact.videoPath, "scene video path");
    const finalFramePath = resolveWorkspacePath(root, artifact.finalFramePath, "scene final-frame path");
    if (videoPath === output || finalFramePath === output) {
      throw assemblyError("ASSEMBLY_PATH_COLLISION", "The final output cannot overwrite a scene artifact.");
    }
    normalizedScenes.push({
      sceneId: scene.sceneId,
      durationSeconds: cleanDuration(scene.durationSeconds),
      videoPath,
      finalFramePath
    });
  }

  const hasSpokenContent = manifest.scenes.some((scene) =>
    Array.isArray(scene.audio?.spokenLines) && scene.audio.spokenLines.length > 0
  );
  const musicRequired = typeof manifest.project.backgroundMusicDirection === "string"
    && manifest.project.backgroundMusicDirection.trim().length > 0;
  const dialoguePath = audioTracks.dialoguePath
    ? resolveWorkspacePath(root, audioTracks.dialoguePath, "dialogue audio path")
    : null;
  const musicPath = audioTracks.musicPath
    ? resolveWorkspacePath(root, audioTracks.musicPath, "background music path")
    : null;

  if (hasSpokenContent && !dialoguePath) {
    throw assemblyError("ASSEMBLY_DIALOGUE_AUDIO_MISSING", "Hindi narration or dialogue exists, but the mixed Hindi voice track is missing.");
  }
  if (musicRequired && !musicPath) {
    throw assemblyError("ASSEMBLY_MUSIC_AUDIO_MISSING", "Background music is requested, but its audio track is missing.");
  }
  if (dialoguePath === output || musicPath === output) {
    throw assemblyError("ASSEMBLY_PATH_COLLISION", "The final output cannot overwrite an audio input.");
  }

  const args = ["-hide_banner", "-loglevel", "error", "-nostdin", "-n"];
  for (const scene of normalizedScenes) args.push("-i", scene.videoPath);

  let nextInputIndex = normalizedScenes.length;
  const dialogueInputIndex = dialoguePath ? nextInputIndex++ : null;
  if (dialoguePath) args.push("-i", dialoguePath);
  const musicInputIndex = musicPath ? nextInputIndex++ : null;
  if (musicPath) args.push("-stream_loop", "-1", "-i", musicPath);

  const filters = [];
  normalizedScenes.forEach((scene, index) => {
    filters.push(
      "[" + index + ":v:0]trim=duration=" + scene.durationSeconds
      + ",setpts=PTS-STARTPTS,scale=" + dimensions.width + ":" + dimensions.height
      + ":force_original_aspect_ratio=decrease,pad=" + dimensions.width + ":" + dimensions.height
      + ":(ow-iw)/2:(oh-ih)/2,setsar=1,fps=" + fps + ",format=yuv420p[v" + index + "]"
    );
  });
  const videoInputs = normalizedScenes.map((scene, index) => "[v" + index + "]").join("");
  filters.push(videoInputs + "concat=n=" + normalizedScenes.length + ":v=1:a=0[vout]");

  const audioLabels = [];
  if (dialogueInputIndex !== null) {
    filters.push(
      "[" + dialogueInputIndex + ":a:0]aresample=48000,apad,atrim=duration="
      + durationSeconds + ",volume=1.0[dialogue]"
    );
    audioLabels.push("[dialogue]");
  }
  if (musicInputIndex !== null) {
    filters.push(
      "[" + musicInputIndex + ":a:0]aresample=48000,atrim=duration="
      + durationSeconds + ",volume=0.16[music]"
    );
    audioLabels.push("[music]");
  }
  if (audioLabels.length === 2) {
    filters.push("[dialogue][music]amix=inputs=2:duration=longest:dropout_transition=2,alimiter=limit=0.95[aout]");
  } else if (audioLabels.length === 1) {
    filters.push(audioLabels[0] + "alimiter=limit=0.95[aout]");
  }

  args.push("-filter_complex", filters.join(";"), "-map", "[vout]");
  if (audioLabels.length) args.push("-map", "[aout]");
  else args.push("-an");
  args.push(
    "-t", String(durationSeconds),
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "23",
    "-pix_fmt", "yuv420p",
    "-r", String(fps)
  );
  if (audioLabels.length) args.push("-c:a", "aac", "-b:a", "160k", "-ar", "48000");
  args.push("-movflags", "+faststart", "-max_muxing_queue_size", "2048", "-f", "mp4", output);

  return {
    command: "ffmpeg",
    args,
    workspaceDir: root,
    outputPath: output,
    durationSeconds,
    width: dimensions.width,
    height: dimensions.height,
    aspectRatio,
    expectedAudio: audioLabels.length > 0,
    sceneCount: normalizedScenes.length,
    inputs: {
      scenes: normalizedScenes,
      dialoguePath,
      musicPath
    }
  };
}

function appendTail(current, chunk, limit) {
  const next = current + chunk.toString("utf8");
  return next.length > limit ? next.slice(-limit) : next;
}

function runProcess(binary, args, {
  spawnImpl = nodeSpawn,
  timeoutMs = 30 * 60 * 1000,
  missingCode = "MEDIA_BINARY_NOT_INSTALLED",
  outputLimit = 1_000_000
} = {}) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawnImpl(binary, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    } catch (error) {
      reject(assemblyError(missingCode, error.message || "The media binary could not be started."));
      return;
    }

    let stdout = "";
    let stderr = "";
    let settled = false;
    let timer;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      callback(value);
    };

    child.stdout?.on("data", (chunk) => { stdout = appendTail(stdout, chunk, outputLimit); });
    child.stderr?.on("data", (chunk) => { stderr = appendTail(stderr, chunk, 64_000); });
    child.once("error", (error) => {
      finish(reject, assemblyError(missingCode, error.message || "The media binary could not be started."));
    });
    timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(reject, assemblyError("MEDIA_PROCESS_TIMEOUT", binary + " exceeded its execution time limit."));
    }, timeoutMs);
    timer.unref?.();
    child.once("close", (code, signal) => {
      if (code === 0) {
        finish(resolve, stdout);
      } else {
        finish(reject, assemblyError(
          "MEDIA_PROCESS_FAILED",
          binary + " exited with code " + code + (signal ? " (" + signal + ")" : "")
            + (stderr ? ": " + stderr.slice(-4_000) : ".")
        ));
      }
    });
  });
}

async function assertWorkspaceFile(workspaceRoot, filePath, fieldName) {
  const info = await lstat(filePath);
  if (!info.isFile() || info.isSymbolicLink() || info.size <= 0) {
    throw assemblyError("ASSEMBLY_INPUT_INVALID", fieldName + " must be a non-empty regular file, not a symlink.");
  }
  const actual = await realpath(filePath);
  if (!isInside(workspaceRoot, actual)) {
    throw assemblyError("ASSEMBLY_PATH_INVALID", fieldName + " resolves outside the job workspace.");
  }
  return { path: actual, sizeBytes: info.size };
}

async function assertOutputDoesNotExist(outputPath) {
  try {
    await lstat(outputPath);
    throw assemblyError("ASSEMBLY_OUTPUT_EXISTS", "The output path already exists; use a fresh job-local output path.");
  } catch (error) {
    if (error?.code === "ENOENT") return;
    throw error;
  }
}

async function probeMedia(filePath, options) {
  const stdout = await runProcess(options.ffprobePath, [
    "-v", "error",
    "-show_streams",
    "-show_format",
    "-of", "json",
    filePath
  ], {
    spawnImpl: options.spawnImpl,
    timeoutMs: options.probeTimeoutMs,
    missingCode: "FFPROBE_NOT_INSTALLED",
    outputLimit: 2_000_000
  });
  try {
    return JSON.parse(stdout);
  } catch {
    throw assemblyError("MEDIA_PROBE_INVALID", "ffprobe returned invalid media metadata.");
  }
}

function mediaDuration(metadata) {
  const value = Number(metadata?.format?.duration
    ?? metadata?.streams?.find((stream) => stream.codec_type === "video")?.duration);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export async function assembleSceneClips({
  manifest,
  sceneArtifacts,
  audioTracks = {},
  workspaceDir,
  outputPath = "assembled/final.mp4",
  width,
  height,
  fps = DEFAULT_FPS,
  ffmpegPath = "ffmpeg",
  ffprobePath = "ffprobe",
  spawnImpl = nodeSpawn,
  timeoutMs = 30 * 60 * 1000,
  probeTimeoutMs = 30_000
} = {}) {
  const plan = buildFfmpegAssemblyPlan({
    manifest, sceneArtifacts, audioTracks, workspaceDir, outputPath, width, height, fps
  });
  const workspaceRoot = await realpath(plan.workspaceDir);
  const filesToCheck = [];
  for (const scene of plan.inputs.scenes) {
    filesToCheck.push([scene.videoPath, "scene motion clip"]);
    filesToCheck.push([scene.finalFramePath, "scene final frame"]);
  }
  if (plan.inputs.dialoguePath) filesToCheck.push([plan.inputs.dialoguePath, "Hindi dialogue audio"]);
  if (plan.inputs.musicPath) filesToCheck.push([plan.inputs.musicPath, "background music audio"]);

  for (const [filePath, label] of filesToCheck) {
    await assertWorkspaceFile(workspaceRoot, filePath, label);
  }

  const videoMetadata = [];
  for (let index = 0; index < plan.inputs.scenes.length; index += 1) {
    const scene = plan.inputs.scenes[index];
    const metadata = await probeMedia(scene.videoPath, { ffprobePath, spawnImpl, probeTimeoutMs });
    const video = metadata.streams?.find((stream) => stream.codec_type === "video");
    const duration = mediaDuration(metadata);
    if (!video || !Number.isInteger(Number(video.width)) || !Number.isInteger(Number(video.height))
      || duration < scene.durationSeconds - 0.5 || duration > scene.durationSeconds + 2) {
      throw assemblyError("SCENE_CLIP_INVALID", "Scene " + scene.sceneId + " does not contain a valid motion-video clip of the planned duration.");
    }
    videoMetadata.push({ sceneId: scene.sceneId, durationSeconds: duration });
  }
  const totalInputDuration = videoMetadata.reduce((total, item) => total + item.durationSeconds, 0);
  if (Math.abs(totalInputDuration - plan.durationSeconds) > Math.max(1, plan.sceneCount * 0.25)) {
    throw assemblyError("SCENE_DURATION_MISMATCH", "The scene clips do not cover the planned project duration.");
  }

  for (const audioPath of [plan.inputs.dialoguePath, plan.inputs.musicPath].filter(Boolean)) {
    const metadata = await probeMedia(audioPath, { ffprobePath, spawnImpl, probeTimeoutMs });
    if (!metadata.streams?.some((stream) => stream.codec_type === "audio")) {
      throw assemblyError("ASSEMBLY_AUDIO_INVALID", "An audio input does not contain an audio stream.");
    }
  }

  await mkdir(path.dirname(plan.outputPath), { recursive: true });
  const outputParent = await realpath(path.dirname(plan.outputPath));
  if (!isInside(workspaceRoot, outputParent)) {
    throw assemblyError("ASSEMBLY_PATH_INVALID", "The output directory resolves outside the job workspace.");
  }
  await assertOutputDoesNotExist(plan.outputPath);
  await runProcess(ffmpegPath, plan.args, {
    spawnImpl,
    timeoutMs,
    missingCode: "FFMPEG_NOT_INSTALLED",
    outputLimit: 64_000
  });

  const outputInfo = await lstat(plan.outputPath);
  if (!outputInfo.isFile() || outputInfo.isSymbolicLink() || outputInfo.size <= 0 || outputInfo.size > MAX_OUTPUT_BYTES) {
    throw assemblyError("ASSEMBLY_OUTPUT_INVALID", "FFmpeg did not produce a regular output file within the 2 GB limit.");
  }
  const actualOutputPath = await realpath(plan.outputPath);
  if (!isInside(workspaceRoot, actualOutputPath)) {
    throw assemblyError("ASSEMBLY_PATH_INVALID", "The assembled output resolves outside the job workspace.");
  }
  const outputStat = await stat(actualOutputPath);
  const outputMetadata = await probeMedia(actualOutputPath, { ffprobePath, spawnImpl, probeTimeoutMs });
  const outputVideo = outputMetadata.streams?.find((stream) => stream.codec_type === "video");
  const outputAudio = outputMetadata.streams?.find((stream) => stream.codec_type === "audio");
  const outputDuration = mediaDuration(outputMetadata);
  const formatNames = String(outputMetadata.format?.format_name || "").split(",");
  if (!formatNames.includes("mp4")
    || !outputVideo
    || outputVideo.codec_name !== "h264"
    || Number(outputVideo.width) !== plan.width
    || Number(outputVideo.height) !== plan.height
    || outputDuration < plan.durationSeconds - 1
    || outputDuration > plan.durationSeconds + 1
    || (plan.expectedAudio && !outputAudio)) {
    throw assemblyError("ASSEMBLY_OUTPUT_INVALID", "The assembled file failed MP4, codec, dimension, duration or audio verification.");
  }

  return {
    path: actualOutputPath,
    mimeType: "video/mp4",
    durationSeconds: outputDuration,
    width: plan.width,
    height: plan.height,
    aspectRatio: plan.aspectRatio,
    sizeBytes: outputStat.size,
    videoCodec: "h264",
    audioCodec: outputAudio?.codec_name || null,
    sceneCount: plan.sceneCount
  };
}
