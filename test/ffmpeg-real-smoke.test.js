import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createScenePlan } from "../lib/scene-planner.js";
import { createRenderManifest } from "../lib/render-manifest.js";
import { assembleSceneClips } from "../worker/ffmpeg-assembler.js";

const toolsAvailable = ["ffmpeg", "ffprobe"].every((binary) =>
  spawnSync(binary, ["-version"], { stdio: "ignore" }).status === 0
);

function run(binary, args, cwd) {
  const result = spawnSync(binary, args, {
    cwd,
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 4 * 1024 * 1024
  });
  assert.equal(
    result.status,
    0,
    binary + " failed (" + result.status + "): " + (result.stderr || result.error?.message || "unknown error")
  );
  return result.stdout || "";
}

function frameDigest(clipPath, seconds, cwd) {
  return run("ffmpeg", [
    "-hide_banner", "-loglevel", "error",
    "-ss", String(seconds),
    "-i", clipPath,
    "-frames:v", "1",
    "-f", "md5",
    "-"
  ], cwd).trim();
}

test("real FFmpeg smoke test assembles moving scene clips into a verified MP4", {
  skip: toolsAvailable ? false : "ffmpeg and ffprobe are required for the real-media smoke test"
}, async () => {
  const workspaceDir = await mkdtemp(path.join(tmpdir(), "ai-animation-real-ffmpeg-"));
  try {
    for (const folder of ["clips", "frames", "audio", "assembled"]) {
      await mkdir(path.join(workspaceDir, folder), { recursive: true });
    }

    const story = Array.from({ length: 60 }, (_, index) => "storybeat" + index).join(" ");
    const request = {
      title: "Real FFmpeg smoke test",
      mode: "story",
      story,
      style: "3D Realistic",
      aspectRatio: "9:16",
      durationSeconds: 30,
      voiceDirection: "Hindi narration test",
      music: "Soft instrumental test track",
      lipSync: false,
      characterContinuity: true
    };
    const scenePlan = createScenePlan(request);
    const capabilities = {
      motionVideo: true,
      hindiTts: true,
      lipSync: true,
      backgroundMusic: true,
      characterConsistency: true,
      privateStorage: true,
      ffmpeg: true
    };
    const manifest = createRenderManifest({
      request,
      scenePlan,
      capabilities,
      now: () => new Date("2026-12-01T04:30:00.000Z")
    });

    assert.equal(manifest.preflight.readyForRender, true);
    assert.equal(manifest.scenes.length, 4);
    assert.equal(manifest.project.plannedDurationSeconds, 30);

    const sceneArtifacts = [];
    for (const scene of manifest.scenes) {
      const clipRelative = "clips/" + scene.sceneId + ".mp4";
      const frameRelative = "frames/" + scene.sceneId + ".png";
      run("ffmpeg", [
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "lavfi",
        "-i", "testsrc2=size=320x180:rate=24:duration=" + scene.durationSeconds,
        "-an",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        clipRelative
      ], workspaceDir);
      run("ffmpeg", [
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "lavfi",
        "-i", "color=c=black:s=16x16",
        "-frames:v", "1",
        frameRelative
      ], workspaceDir);
      sceneArtifacts.push({
        sceneId: scene.sceneId,
        videoPath: clipRelative,
        finalFramePath: frameRelative
      });
    }

    run("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi",
      "-i", "sine=frequency=440:sample_rate=48000:duration=30",
      "-c:a", "pcm_s16le",
      "audio/dialogue.wav"
    ], workspaceDir);
    run("ffmpeg", [
      "-hide_banner", "-loglevel", "error", "-y",
      "-f", "lavfi",
      "-i", "sine=frequency=220:sample_rate=48000:duration=30",
      "-c:a", "pcm_s16le",
      "audio/music.wav"
    ], workspaceDir);

    const firstClip = path.join(workspaceDir, sceneArtifacts[0].videoPath);
    assert.notEqual(
      frameDigest(firstClip, 0.5, workspaceDir),
      frameDigest(firstClip, 1.5, workspaceDir),
      "the source clip must contain changing frames, not a still image"
    );

    const output = await assembleSceneClips({
      manifest,
      sceneArtifacts,
      audioTracks: {
        dialoguePath: "audio/dialogue.wav",
        musicPath: "audio/music.wav"
      },
      workspaceDir
    });

    assert.equal(output.mimeType, "video/mp4");
    assert.equal(output.videoCodec, "h264");
    assert.equal(output.audioCodec, "aac");
    assert.equal(output.width, 576);
    assert.equal(output.height, 1024);
    assert.equal(output.aspectRatio, "9:16");
    assert.equal(output.sceneCount, 4);
    assert.ok(output.durationSeconds >= 29 && output.durationSeconds <= 31);
    assert.ok(output.sizeBytes > 0);

    const metadata = JSON.parse(run("ffprobe", [
      "-v", "error",
      "-show_streams",
      "-show_format",
      "-of", "json",
      output.path
    ], workspaceDir));
    assert.ok(metadata.streams.some((stream) => stream.codec_type === "video" && stream.codec_name === "h264"));
    assert.ok(metadata.streams.some((stream) => stream.codec_type === "audio" && stream.codec_name === "aac"));
  } finally {
    await rm(workspaceDir, { recursive: true, force: true });
  }
});
