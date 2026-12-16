/* INDIA AI full-screen creator controls. Real generation is gated until model APIs are connected. */
(() => {
  const $ = id => document.getElementById(id);
  const app = $("flowApp");
  if (!app) return;
  let mode = "video";
  let ratio = "9:16";
  let quality = "720p";
  let count = 1;
  let referenceUrl = "";
  const prompt = $("flowPrompt");
  const status = $("composerStatus");
  const sheet = $("settingsSheet");
  const agent = $("agentSuggestions");
  const stageEmpty = $("stageEmpty");
  const stagePreview = $("stagePreview");
  const image = $("stageImage");
  const modelLabel = $("modelLabel");

  function notify(message) {
    const toast = $("flowToast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove("show"), 2800);
  }
  function updateMode(next) {
    mode = next;
    app.querySelectorAll(".mode-switch [data-mode]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    });
    agent.hidden = mode !== "agent";
    if (mode === "agent") {
      stageEmpty.hidden = true;
      stagePreview.hidden = true;
      prompt.placeholder = "What would you like the agent to create?";
      $("imageSettingGroup").hidden = true;
      $("modelSettingGroup").hidden = false;
      modelLabel.textContent = "Agent";
      $("creditEstimate").textContent = "Agent model required";
    } else {
      stageEmpty.hidden = !!referenceUrl;
      stagePreview.hidden = !referenceUrl;
      prompt.placeholder = mode === "image" ? "Describe the image you want to create…" : "What do you want to make?";
      $("imageSettingGroup").hidden = mode !== "image";
      $("modelSettingGroup").hidden = mode === "image";
      modelLabel.textContent = mode === "image" ? "Image model" : "Video model";
      $("creditEstimate").textContent = "Model connection required";
    }
    status.textContent = "";
  }
  app.querySelectorAll(".mode-switch [data-mode]").forEach(button => button.addEventListener("click", () => updateMode(button.dataset.mode)));
  $("settingsButton").addEventListener("click", () => { sheet.hidden = !sheet.hidden; });
  $("doneSettings").addEventListener("click", () => { sheet.hidden = true; });
  $("closeSettings").addEventListener("click", () => { sheet.hidden = true; });
  $("modelButton").addEventListener("click", () => { sheet.hidden = false; $("modelSettingGroup").scrollIntoView({block:"nearest",behavior:"smooth"}); });
  $("historyButton").addEventListener("click", () => notify("Your creations history will appear here after generation is connected."));
  $("attachButton").addEventListener("click", () => $("flowUpload").click());
  $("flowUpload").addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8*1024*1024) {
      notify("Please choose a JPG, PNG or WebP image under 8 MB.");
      event.target.value = "";
      return;
    }
    if (referenceUrl) URL.revokeObjectURL(referenceUrl);
    referenceUrl = URL.createObjectURL(file);
    image.src = referenceUrl;
    stagePreview.hidden = false;
    stageEmpty.hidden = true;
    if (mode === "video") prompt.placeholder = "Describe how this image should move…";
    notify("Reference image attached.");
  });
  app.querySelectorAll("[data-ratio]").forEach(button => button.addEventListener("click", () => {
    ratio = button.dataset.ratio;
    app.querySelectorAll("[data-ratio]").forEach(b => b.classList.toggle("selected", b === button));
  }));
  app.querySelectorAll("[data-quality]").forEach(button => button.addEventListener("click", () => {
    quality = button.dataset.quality;
    app.querySelectorAll("[data-quality]").forEach(b => b.classList.toggle("selected", b === button));
  }));
  app.querySelectorAll("[data-count]").forEach(button => button.addEventListener("click", () => {
    count = Number(button.dataset.count);
    app.querySelectorAll("[data-count]").forEach(b => b.classList.toggle("selected", b === button));
  }));
  $("durationRange").addEventListener("input", event => {
    const seconds = Number(event.target.value);
    $("durationLabel").textContent = seconds >= 60 ? (seconds % 60 ? Math.floor(seconds/60)+"m "+seconds%60+"s" : seconds/60+"m") : seconds+"s";
  });
  app.querySelectorAll("[data-agent]").forEach(button => button.addEventListener("click", () => {
    prompt.value = button.dataset.agent + ": ";
    prompt.focus();
    updateMode("agent");
  }));
  $("generateButton").addEventListener("click", () => {
    const text = prompt.value.trim();
    if (!text) {
      status.textContent = "पहले अपना आइडिया लिखें।";
      prompt.focus();
      return;
    }
    const model = mode === "image" ? $("flowImageModel").value : $("flowModel").value;
    if (!model) {
      status.textContent = "पहले Settings में एक connected AI model चुनना होगा।";
      sheet.hidden = false;
      (mode === "image" ? $("imageSettingGroup") : $("modelSettingGroup")).scrollIntoView({block:"nearest",behavior:"smooth"});
      return;
    }
    status.textContent = "यह मॉडल अभी INDIA AI सर्वर से कनेक्ट नहीं है। कोई नकली generation शुरू नहीं की गई।";
  });
  updateMode("video");
})();
