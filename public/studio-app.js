/* Unified chat composer, settings, attachment, voice input and in-chat media preview. */
(() => {
  const $ = id => document.getElementById(id);
  const app = $("flowApp");
  if (!app) return;
  let mode="video", workspace="agents", ratio="9:16", quality="720p", count=1, referenceFile=null, referenceUrl="";
  const prompt=$("flowPrompt"), thread=$("chatThread"), messages=$("chatMessages"), sheet=$("settingsSheet"), suggestions=$("agentSuggestions"), status=$("composerStatus");
  const scrollBottom=()=>{thread.scrollTop=thread.scrollHeight;};
  const notify=message=>{status.textContent=message;};
  const addMessage=(text,kind="user")=>{
    $("chatWelcome").hidden=true;
    const el=document.createElement("div");el.className="chat-message "+(kind==="assistant"?"assistant":"");el.textContent=text;messages.appendChild(el);scrollBottom();return el;
  };
  const addMedia=(url,type="video")=>{
    $("chatWelcome").hidden=true;
    const card=document.createElement("article");card.className="chat-result";
    const media=document.createElement(type==="video"?"video":"img");
    media.src=url;
    if(type==="video"){media.controls=true;media.playsInline=true;media.preload="metadata";}
    else media.alt="Generated image";
    card.appendChild(media);
    const footer=document.createElement("div");footer.className="result-footer";
    const label=document.createElement("span");label.textContent=type==="video"?"Generated video":"Generated image";
    const link=document.createElement("a");link.href=url;link.download=type==="video"?"india-ai-video.mp4":"india-ai-image.png";link.textContent="↓ Download";
    footer.append(label,link);card.appendChild(footer);messages.appendChild(card);scrollBottom();
  };
  function setMode(next){
    mode=next;
    app.querySelectorAll("[data-mode]").forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));});
    if(mode==="agent"){suggestions.classList.add("show");prompt.placeholder="Ask the AI agent to plan or create…";}
    else{suggestions.classList.remove("show");prompt.placeholder=mode==="image"?"Describe the image you want to create…":referenceFile?"Describe how this image should move…":"What do you want to make?";}
    $("durationRange").disabled=mode==="image";
    notify("");
  }
  function setWorkspace(next){
    workspace=next;
    app.querySelectorAll("[data-workspace]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.workspace===workspace)));
    suggestions.classList.toggle("show",workspace==="agents" && mode==="agent");
    if(workspace==="tools"){setMode("video");suggestions.classList.add("show");}
    else if(mode==="agent")suggestions.classList.add("show");
  }
  app.querySelectorAll("[data-workspace]").forEach(b=>b.addEventListener("click",()=>setWorkspace(b.dataset.workspace)));
  app.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
  $("settingsButton").addEventListener("click",()=>{sheet.hidden=!sheet.hidden;});
  $("doneSettings").addEventListener("click",()=>sheet.hidden=true);
  $("attachButton").addEventListener("click",()=>$("flowUpload").click());
  $("flowUpload").addEventListener("change",e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>8*1024*1024){notify("Choose JPG, PNG or WebP under 8 MB.");e.target.value="";return;}
    if(referenceUrl)URL.revokeObjectURL(referenceUrl);
    referenceFile=file;referenceUrl=URL.createObjectURL(file);
    $("attachedThumb").src=referenceUrl;$("attachedName").textContent=file.name;$("attachedReference").hidden=false;
    if(mode==="video")prompt.placeholder="Describe how this image should move…";
    notify("Reference image attached.");
  });
  $("removeAttachment").addEventListener("click",()=>{
    if(referenceUrl)URL.revokeObjectURL(referenceUrl);
    referenceUrl="";referenceFile=null;$("flowUpload").value="";$("attachedReference").hidden=true;
    prompt.placeholder="What do you want to make?";
  });
  app.querySelectorAll("[data-ratio]").forEach(b=>b.addEventListener("click",()=>{ratio=b.dataset.ratio;app.querySelectorAll("[data-ratio]").forEach(x=>x.classList.toggle("selected",x===b));}));
  app.querySelectorAll("[data-quality]").forEach(b=>b.addEventListener("click",()=>{quality=b.dataset.quality;app.querySelectorAll("[data-quality]").forEach(x=>x.classList.toggle("selected",x===b));}));
  app.querySelectorAll("[data-count]").forEach(b=>b.addEventListener("click",()=>{count=Number(b.dataset.count);app.querySelectorAll("[data-count]").forEach(x=>x.classList.toggle("selected",x===b));}));
  $("durationRange").addEventListener("input",e=>{const n=Number(e.target.value);$("durationLabel").textContent=n<60?n+"s":n%60?Math.floor(n/60)+"m "+n%60+"s":n/60+"m";});
  app.querySelectorAll("[data-agent]").forEach(b=>b.addEventListener("click",()=>{setMode("agent");prompt.value=b.dataset.agent+": ";prompt.focus();}));
  $("languageButton").addEventListener("click",()=>notify("Prompt language: Hindi or English. Type naturally in either language."));
  $("historyButton").addEventListener("click",()=>notify("Your completed creations will appear in this chat history when generation storage is connected."));
  $("micButton").addEventListener("click",()=>{
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){notify("Voice typing is not supported in this browser. Use your keyboard microphone.");return;}
    const rec=new SR();rec.lang="hi-IN";rec.interimResults=false;
    rec.onresult=e=>{prompt.value+=(prompt.value?" ":"")+e.results[0][0].transcript;prompt.focus();};
    rec.onerror=()=>notify("Could not capture voice. Please try again.");
    rec.start();notify("Listening… बोलना शुरू करें।");
  });
  async function sendPrompt(){
    const text=prompt.value.trim();if(!text){notify("पहले अपना prompt लिखें।");prompt.focus();return;}
    addMessage(text,"user");prompt.value="";notify("");
    const model=$("flowModel").value;
    if(mode==="agent"){
      addMessage("Agent request तैयार है। इसके लिए INDIA AI के साथ एक वास्तविक AI chat/agent API कनेक्ट करना बाकी है।","assistant");return;
    }
    if(mode==="image"){
      addMessage("Image generation शुरू करने के लिए secure server model connection चाहिए। अभी यह वेबसाइट GitHub Pages पर है, इसलिए image API उपलब्ध नहीं है।","assistant");return;
    }
    addMessage("Video request तैयार है। अभी video generation worker और secure model API कनेक्ट नहीं हैं, इसलिए कोई नकली render या download नहीं दिखाया जाएगा।","assistant");
    if(!model)notify("Settings में model चुनें। Model selector में दिखे नाम अभी API-connected होने की पुष्टि नहीं करते।");
  }
  $("generateButton").addEventListener("click",sendPrompt);
  prompt.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendPrompt();}});
  setMode("video");setWorkspace("agents");
})();
