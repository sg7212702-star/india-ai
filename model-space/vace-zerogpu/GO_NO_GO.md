# VACE ZeroGPU benchmark — go/no-go checklist

This checklist separates a passing repository test from a successful model run.

## A. Repository checks

- [ ] Python syntax check passes for `app.py`.
- [ ] ZeroGPU contract tests pass.
- [ ] Node syntax and unit tests pass.
- [ ] CI run is green for the exact benchmark commit.

A green CI run does **not** prove the model can load or generate on a real ZeroGPU worker.

## B. Space setup

- [ ] Create a Gradio Space under an eligible Hugging Face account.
- [ ] Select ZeroGPU hardware in Space settings.
- [ ] Copy `app.py`, `requirements.txt`, and `README.md` to the Space root.
- [ ] Wait for the model download and startup pack step to finish.
- [ ] Confirm the Space is healthy before submitting a request.
- [ ] Use only a synthetic or public-domain reference image; never upload private customer photos to this public benchmark.

## C. One controlled motion test

- [ ] Submit one 8 MB-or-smaller reference image (maximum 4 megapixels).
- [ ] Use a short English motion prompt with one simple action.
- [ ] Confirm a real MP4 is returned, not a still image or placeholder.
- [ ] Confirm the clip contains visibly different frames.
- [ ] Confirm the extracted final frame matches the last decoded video frame.
- [ ] Record GPU model, peak allocated/reserved VRAM, inference seconds, frame count, duration, and output size.
- [ ] Inspect the Space logs for warnings and errors.

## D. Pass criteria

The benchmark passes only when all are true:

1. The real ZeroGPU function completes within its 240-second limit.
2. The output MP4 can be decoded and contains motion across multiple frames.
3. The final-frame extraction is valid.
4. The measured resource use and latency are recorded.
5. No private image or long-lived customer asset is stored in the public Space.

If any condition fails, mark the model **not yet feasible on this free setup**. Do not switch to slideshow output or silently claim success.

## E. Production is still blocked after this benchmark

A successful single-user test is not production readiness. Before enabling the Studio generation queue, implement and test:

- Private authenticated asset transfer and storage.
- Per-user daily quota of two accepted generations.
- One active generation per user, enforced server-side.
- Global queue limits and back-pressure for shared GPU capacity.
- Job cancellation, timeout, retries, and cleanup.
- Isolation between users' input and output files.
- A production GPU budget and capacity plan.

The free ZeroGPU benchmark must not be used as a shared customer backend or as a promise of two completed videos per user per day.
