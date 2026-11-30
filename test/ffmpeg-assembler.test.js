import test from "node:test";
import assert from "node:assert/strict";
import { createScenePlan } from "../lib/scene-planner.js";
import { createRenderManifest } from "../lib/render-manifest.js";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildFfmpegAssemblyPlan, assembleSceneClips } from "../worker/ffmpeg-assembler.js";

const story = "दादाजी सुबह गाँव के पुराने मंदिर की ओर धीरे धीरे चलते हैं। रास्ते में उन्हें एक घायल सफेद कबूतर दिखाई देता है। वे उसे प्यार से उठाकर पानी पिलाते हैं। तभी मंदिर की घंटियाँ अपने आप बजने लगती हैं और आकाश में तेज प्रकाश फैल जाता है। दादाजी आश्चर्य से ऊपर देखते हैं। मंदिर के द्वार पर एक दिव्य आकृति प्रकट होती है और कबूतर सुरक्षित उड़ने लगता है।";
const request = {
  title: "दादाजी और सफेद कबूतर",
  mode: "story",
  story,
  style: "3D Realistic",
  aspectRatio: "9:16",
  durationSeconds: 30,
  voiceDirection: "Warm Hindi storyteller",
  music: "Cinematic score",
  lipSync: true,
  characterContinuity: true
};
const capabilities = {
  motionVideo: true,
  hindiTts: true,
  lipSync: true,
  backgroundMusic: true,
  characterConsistency: true,
  privateStorage: true,
  ffmpeg: true
};

function makeManifest(aspectRatio = "9:16", ready = true) {
  const nextRequest = { ...request, aspectRatio };
  const scenePlan = createScenePlan(nextRequest);
  return createRenderManifest({
    request: nextRequest,
    scenePlan,
    capabilities: ready ? capabilities : {},
    now: () => new Date("2026-11-29T04:30:00.000Z")
  });
}

function artifactsFor(manifest) {
  return manifest.scenes.map((scene) => ({
    sceneId: scene.sceneId,
    videoPath: "clips/" + scene.sceneId + ".mp4",
    finalFramePath: "frames/" + scene.sceneId + ".png"
  }));
}

const baseOptions = (manifest) => ({
  manifest,
  sceneArtifacts: artifactsFor(manifest),
  audioTracks: {
    dialoguePath: "audio/dialogue.wav",
    musicPath: "audio/music.wav"
  },
  workspaceDir: "/tmp/ai-animation-job"
});

test("builds a 9:16 H.264/AAC MP4 plan with sequential scene inputs and Hindi audio mix", () => {
  const manifest = makeManifest("9:16");
  const plan = buildFfmpegAssemblyPlan(baseOptions(manifest));

  assert.equal(plan.command, "ffmpeg");
  assert.equal(plan.aspectRatio, "9:16");
  assert.equal(plan.width, 576);
  assert.equal(plan.height, 1024);
  assert.equal(plan.sceneCount, manifest.scenes.length);
  assert.equal(plan.expectedAudio, true);
  assert.ok(plan.args.includes("libx264"));
  assert.ok(plan.args.includes("aac"));
  assert.ok(plan.args.includes("-nostdin"));
  assert.ok(plan.args.includes("-n"));
  assert.ok(!plan.args.includes("-y"));
  assert.ok(plan.args.some((value) => value.includes("amix=inputs=2:duration=longest:dropout_transition=2,alimiter=limit=0.95[aout]")));
  assert.ok(plan.args.some((value) => value.includes("concat=n=" + manifest.scenes.length + ":v=1:a=0[vout]")));
  assert.ok(plan.args.includes(plan.outputPath));
});

test("builds a landscape 16:9 output without changing the manifest scene order", () => {
  const manifest = makeManifest("16:9");
  const plan = buildFfmpegAssemblyPlan(baseOptions(manifest));

  assert.equal(plan.width, 1280);
  assert.equal(plan.height, 720);
  assert.equal(plan.aspectRatio, "16:9");
  assert.equal(plan.inputs.scenes[0].sceneId, manifest.scenes[0].sceneId);
});

test("rejects a missing scene clip or final frame", () => {
  const manifest = makeManifest();
  const artifacts = artifactsFor(manifest);
  artifacts.pop();
  assert.throws(
    () => buildFfmpegAssemblyPlan({ ...baseOptions(manifest), sceneArtifacts: artifacts }),
    { code: "ASSEMBLY_SCENE_ARTIFACTS_MISSING" }
  );

  const missingFrame = artifactsFor(manifest);
  missingFrame[0].finalFramePath = "";
  assert.throws(
    () => buildFfmpegAssemblyPlan({ ...baseOptions(manifest), sceneArtifacts: missingFrame }),
    { code: "ASSEMBLY_PATH_INVALID" }
  );
});

test("rejects scene artifacts supplied in the wrong order", () => {
  const manifest = makeManifest();
  const artifacts = artifactsFor(manifest);
  [artifacts[0], artifacts[1]] = [artifacts[1], artifacts[0]];
  assert.throws(
    () => buildFfmpegAssemblyPlan({ ...baseOptions(manifest), sceneArtifacts: artifacts }),
    { code: "ASSEMBLY_SCENE_ORDER_INVALID" }
  );
});

test("rejects paths that escape the per-job workspace", () => {
  const manifest = makeManifest();
  const artifacts = artifactsFor(manifest);
  artifacts[0].videoPath = "../other-user/final.mp4";
  assert.throws(
    () => buildFfmpegAssemblyPlan({ ...baseOptions(manifest), sceneArtifacts: artifacts }),
    { code: "ASSEMBLY_PATH_INVALID" }
  );
});

test("requires a Hindi dialogue mix when the scene plan contains spoken content", () => {
  const manifest = makeManifest();
  assert.throws(
    () => buildFfmpegAssemblyPlan({
      ...baseOptions(manifest),
      audioTracks: { musicPath: "audio/music.wav" }
    }),
    { code: "ASSEMBLY_DIALOGUE_AUDIO_MISSING" }
  );
});

test("requires background music when the project requested it", () => {
  const manifest = makeManifest();
  assert.throws(
    () => buildFfmpegAssemblyPlan({
      ...baseOptions(manifest),
      audioTracks: { dialoguePath: "audio/dialogue.wav" }
    }),
    { code: "ASSEMBLY_MUSIC_AUDIO_MISSING" }
  );
});

test("rejects output dimensions that do not match the selected aspect ratio", () => {
  const manifest = makeManifest("9:16");
  assert.throws(
    () => buildFfmpegAssemblyPlan({ ...baseOptions(manifest), width: 1280, height: 720 }),
    { code: "ASSEMBLY_DIMENSIONS_INVALID" }
  );
});

test("rejects an unsupported manifest aspect ratio instead of silently exporting portrait", () => {
  const manifest = makeManifest("9:16");
  manifest.project.aspectRatio = "1:1";
  assert.throws(
    () => buildFfmpegAssemblyPlan(baseOptions(manifest)),
    { code: "ASSEMBLY_ASPECT_RATIO_INVALID" }
  );
});

test("rejects planning-only manifests before creating an FFmpeg command", () => {
  const manifest = makeManifest("9:16", false);
  assert.throws(
    () => buildFfmpegAssemblyPlan(baseOptions(manifest)),
    { code: "RENDER_MANIFEST_NOT_READY" }
  );
});

test("rejects an output path that would overwrite a scene or audio input", () => {
  const manifest = makeManifest();
  assert.throws(
    () => buildFfmpegAssemblyPlan({ ...baseOptions(manifest), outputPath: "clips/scene-01.mp4" }),
    { code: "ASSEMBLY_PATH_COLLISION" }
  );
});


async function createAssemblyWorkspace(manifest, { symlinkFirstClip = false, existingOutput = false } = {}) {
  const workspaceDir = await mkdtemp(path.join(tmpdir(), "ai-animation-assembly-"));
  const outsideDir = symlinkFirstClip
    ? await mkdtemp(path.join(tmpdir(), "ai-animation-outside-"))
    : null;
  await mkdir(path.join(workspaceDir, "clips"), { recursive: true });
  await mkdir(path.join(workspaceDir, "frames"), { recursive: true });
  await mkdir(path.join(workspaceDir, "audio"), { recursive: true });
  await mkdir(path.join(workspaceDir, "assembled"), { recursive: true });

  const sceneArtifacts = artifactsFor(manifest);
  for (let index = 0; index < sceneArtifacts.length; index += 1) {
    const artifact = sceneArtifacts[index];
    const videoPath = path.join(workspaceDir, artifact.videoPath);
    const framePath = path.join(workspaceDir, artifact.finalFramePath);
    if (symlinkFirstClip && index === 0) {
      const outsideVideo = path.join(outsideDir, "outside.mp4");
      await writeFile(outsideVideo, Buffer.from("outside-video"));
      await symlink(outsideVideo, videoPath);
    } else {
      await writeFile(videoPath, Buffer.from("motion-video"));
    }
    await writeFile(framePath, Buffer.from("final-frame"));
  }

  await writeFile(path.join(workspaceDir, "audio/dialogue.wav"), Buffer.from("dialogue-audio"));
  await writeFile(path.join(workspaceDir, "audio/music.wav"), Buffer.from("music-audio"));
  if (existingOutput) {
    await writeFile(path.join(workspaceDir, "assembled/final.mp4"), Buffer.from("old-output"));
  }

  return {
    workspaceDir,
    outsideDir,
    sceneArtifacts,
    audioTracks: {
      dialoguePath: "audio/dialogue.wav",
      musicPath: "audio/music.wav"
    },
    async cleanup() {
      await rm(workspaceDir, { recursive: true, force: true });
      if (outsideDir) await rm(outsideDir, { recursive: true, force: true });
    }
  };
}

function createFakeMediaSpawn(manifest, workspaceDir) {
  const calls = [];
  const spawnImpl = (binary, args) => {
    calls.push({ binary, args });
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => {};

    setImmediate(async () => {
      if (binary === "ffprobe") {
        const target = args.at(-1);
        const isOutput = target.endsWith(path.join("assembled", "final.mp4"));
        const isAudio = target.endsWith(".wav");
        const scene = manifest.scenes.find((item) => target.includes(item.sceneId));
        const duration = isOutput
          ? manifest.project.plannedDurationSeconds
          : isAudio
            ? manifest.project.plannedDurationSeconds
            : scene?.durationSeconds || 0;
        const metadata = isAudio
          ? {
              streams: [{ codec_type: "audio", codec_name: "pcm_s16le" }],
              format: { duration: String(duration), format_name: "wav" }
            }
          : {
              streams: [
                { codec_type: "video", codec_name: "h264", width: 576, height: 1024 },
                ...(isOutput ? [{ codec_type: "audio", codec_name: "aac" }] : [])
              ],
              format: {
                duration: String(duration),
                format_name: isOutput ? "mov,mp4,m4a,3gp,3g2,mj2" : "mov,mp4"
              }
            };
        child.stdout.once("end", () => child.emit("close", 0, null));
        child.stdout.end(JSON.stringify(metadata));
        return;
      }

      if (binary === "ffmpeg") {
        await writeFile(args.at(-1), Buffer.from("fake-mp4-content"));
        child.stdout.once("end", () => child.emit("close", 0, null));
        child.stdout.end();
        return;
      }

      child.stderr.end("unexpected binary");
      child.emit("close", 1, null);
    });

    return child;
  };
  return { spawnImpl, calls };
}

test("assembles and probes a private job-local MP4 through the injected media process", async () => {
  const manifest = makeManifest();
  const workspace = await createAssemblyWorkspace(manifest);
  const { spawnImpl, calls } = createFakeMediaSpawn(manifest, workspace.workspaceDir);
  try {
    const output = await assembleSceneClips({
      manifest,
      sceneArtifacts: workspace.sceneArtifacts,
      audioTracks: workspace.audioTracks,
      workspaceDir: workspace.workspaceDir,
      spawnImpl
    });
    assert.equal(output.mimeType, "video/mp4");
    assert.equal(output.videoCodec, "h264");
    assert.equal(output.audioCodec, "aac");
    assert.equal(output.width, 576);
    assert.equal(output.height, 1024);
    assert.equal(output.sceneCount, manifest.scenes.length);
    assert.ok(output.sizeBytes > 0);
    assert.ok(calls.some((call) => call.binary === "ffmpeg"));
    assert.ok(calls.filter((call) => call.binary === "ffprobe").length >= manifest.scenes.length + 3);
  } finally {
    await workspace.cleanup();
  }
});

test("refuses symlinked scene inputs before starting ffprobe or FFmpeg", async () => {
  const manifest = makeManifest();
  const workspace = await createAssemblyWorkspace(manifest, { symlinkFirstClip: true });
  const { spawnImpl, calls } = createFakeMediaSpawn(manifest, workspace.workspaceDir);
  try {
    await assert.rejects(
      assembleSceneClips({
        manifest,
        sceneArtifacts: workspace.sceneArtifacts,
        audioTracks: workspace.audioTracks,
        workspaceDir: workspace.workspaceDir,
        spawnImpl
      }),
      { code: "ASSEMBLY_INPUT_INVALID" }
    );
    assert.equal(calls.length, 0);
  } finally {
    await workspace.cleanup();
  }
});

test("refuses to overwrite an existing output MP4", async () => {
  const manifest = makeManifest();
  const workspace = await createAssemblyWorkspace(manifest, { existingOutput: true });
  const { spawnImpl, calls } = createFakeMediaSpawn(manifest, workspace.workspaceDir);
  try {
    await assert.rejects(
      assembleSceneClips({
        manifest,
        sceneArtifacts: workspace.sceneArtifacts,
        audioTracks: workspace.audioTracks,
        workspaceDir: workspace.workspaceDir,
        spawnImpl
      }),
      { code: "ASSEMBLY_OUTPUT_EXISTS" }
    );
    assert.equal(calls.some((call) => call.binary === "ffmpeg"), false);
  } finally {
    await workspace.cleanup();
  }
});
