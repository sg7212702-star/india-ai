/* Additive INDIA AI studio navigation and image-generation screen. */
(() => {
  const $ = (id) => document.getElementById(id);
  const nav = $("studioNav");
  if (!nav) return;
  const views = { video: $("layout"), image: $("imageStudio"), creations: $("jobsDashboard") };
  function showView(name) {
    Object.entries(views).forEach(([key, node]) => { if (node) node.hidden = key !== name; });
    nav.querySelectorAll("[data-view]").forEach(button => button.setAttribute("aria-selected", String(button.dataset.view === name)));
    if (name === "creations") $("jobsDashboard")?.scrollIntoView({behavior:"smooth",block:"start"});
    else window.scrollTo({top:0,behavior:"smooth"});
  }
  nav.addEventListener("click", event => {
    const button = event.target.closest("[data-view]");
    if (button) showView(button.dataset.view);
  });
  showView("video");

  const prompt = $("imagePrompt");
  const generate = $("generateImage");
  const status = $("imageStatus");
  const output = $("imageOutput");
  const image = $("generatedImage");
  const download = $("downloadGeneratedImage");
  let generatedUrl = "";
  async function checkEngine() {
    try {
      const response = await fetch("./api/health", {cache:"no-store"});
      const data = await response.json();
      const ready = response.ok && data.features?.geminiApiEnabled === true;
      $("imageEngineState")?.setAttribute("data-ready", String(ready));
      $("imageEngineState").textContent = ready ? "Image model connected" : "Image model not connected";
    } catch (_) {
      $("imageEngineState").textContent = "Server not connected";
    }
  }
  generate?.addEventListener("click", async () => {
    const text = prompt.value.trim();
    if (!text) { status.textContent = "पहले इमेज का प्रॉम्प्ट लिखें।"; prompt.focus(); return; }
    generate.disabled = true;
    generate.textContent = "Creating image…";
    status.textContent = "Image model से संपर्क किया जा रहा है…";
    output.classList.remove("show");
    try {
      const response = await fetch("./api/image", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({prompt:text})
      });
      const data = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(data.error || "Image generation is not available right now.");
      if (!data.url) throw new Error("Model ने image URL नहीं लौटाया।");
      generatedUrl = new URL(data.url, window.location.href).href;
      image.src = generatedUrl;
      output.classList.add("show");
      status.textContent = "Image तैयार है।";
    } catch (error) {
      status.textContent = error.message || "Image generation failed.";
    } finally {
      generate.disabled = false;
      generate.textContent = "✦ Generate image";
    }
  });
  download?.addEventListener("click", async () => {
    if (!generatedUrl) return;
    try {
      const response = await fetch(generatedUrl);
      if (!response.ok) throw new Error("Download unavailable");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "india-ai-image.png"; a.click();
      URL.revokeObjectURL(url);
    } catch (_) { window.open(generatedUrl, "_blank", "noopener"); }
  });
  checkEngine();
})();
