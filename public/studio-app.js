/* Unified chat composer, settings, attachment, voice input and in-chat media preview. */
(() => {
  const $ = id => document.getElementById(id);
  const app = $("flowApp");
  if (!app) return;
  let mode="video", workspace="agents", ratio="9:16", quality="720p", count=1, referenceFile=null, referenceUrl="";
  const prompt=$("flowPrompt"), thread=$("chatThread"), messages=$("chatMessages"), sheet=$("settingsSheet"), status=$("composerStatus");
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
    if(mode==="agent"){prompt.placeholder="अपना सवाल या काम यहाँ लिखें…";}
    else{prompt.placeholder=mode==="image"?"Describe the image you want to create…":referenceFile?"Describe how this image should move…":"What do you want to make?";}
    $("durationRange").disabled=mode==="image";
    notify("");
  }
  function setWorkspace(next){
    workspace=next;
    app.querySelectorAll("[data-workspace]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.workspace===workspace)));
    if(workspace==="tools"){setMode("video");}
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
  // Automatically infer video settings from the user's prompt; never require manual selection.
  function autoSelectVideoSettings(source){
    const p=String(source||"").toLowerCase();
    const styleSelect=$("videoStyle"), cameraSelect=$("cameraStyle");
    let style="3d-realistic";
    if(/\b(2d|two[- ]?d|anime|cartoon|hand[- ]drawn|illustrat(ed|ion))\b/.test(p)) style="2d-animation";
    else if(/\b(live[- ]?action|photoreal(istic)?|real[- ]?footage|真人)\b/.test(p)) style="live-action-realistic";
    if(styleSelect) styleSelect.value=style;

    let camera="dynamic-cinematic";
    if(/\b(drone|aerial|bird'?s[- ]eye|ऊपर से|हवाई दृश्य)\b/.test(p)) camera="drone-aerial";
    else if(/\b(360|orbit|चारों तरफ|चारों ओर घूम)\b/.test(p)) camera="orbit-360";
    else if(/\b(tracking shot|follow camera|chase camera|action tracking|पीछा करते हुए)\b/.test(p)) camera="close-action";
    if(cameraSelect) cameraSelect.value=camera;

    if(/\b(16\s*:\s*9|landscape|horizontal|widescreen)\b/.test(p)) ratio="16:9";
    else if(/\b(9\s*:\s*16|vertical|portrait|shorts|reels)\b/.test(p)) ratio="9:16";
    app.querySelectorAll("[data-ratio]").forEach(b=>b.classList.toggle("selected",b.dataset.ratio===ratio));
    return {style,camera};
  }
  function buildVideoPrompt(source){
    const selected=autoSelectVideoSettings(source);
    const styleGuide={
      "3d-realistic":"Premium realistic 3D animation, natural anatomy and proportions, detailed materials, expressive faces and cinematic lighting.",
      "2d-animation":"Professional 2D animation, consistent character designs, expressive clean linework and fluid animated motion.",
      "live-action-realistic":"Photorealistic live-action cinema, natural movement, authentic environments and physically plausible lighting."
    }[selected.style];
    const cameraGuide={
      "dynamic-cinematic":"Use purposeful cinematic camera movement that follows the action; avoid an unnecessarily static shot.",
      "orbit-360":"Use a smooth 360-degree orbit only where it suits the described action and keeps the subject readable.",
      "drone-aerial":"Use an aerial establishing move or drone-style tracking only where it suits the described scene.",
      "close-action":"Use dynamic action tracking and readable full-body framing; use close-ups only when useful."
    }[selected.camera];
    const format=ratio==="9:16"?"vertical 9:16 portrait framing":"horizontal 16:9 cinematic widescreen framing";
    return [
      "Create a moving video that follows the user's complete prompt as the source of truth. Automatically interpret the described story, characters, setting, actions, visual style, camera, dialogue and sound. Do not invent a different story or contradict any detail in the prompt.",
      "AUTOMATIC VISUAL STYLE: "+styleGuide+" If the user's prompt explicitly specifies a different visual treatment, follow the user's specification.",
      "AUTOMATIC CAMERA: "+cameraGuide+" Follow any specific camera instructions in the user's prompt in preference to this general guidance.",
      "FORMAT: "+format+". Keep important subjects and action visible within the frame.",
      "Show the described action clearly with natural movement and coherent scene continuity. Preserve the prompt's characters, appearance, clothing, props, location and sequence. Do not add unrequested characters, objects, dialogue or scene changes.",
      "Avoid frozen poses, unintended morphing, flicker, distorted anatomy, duplicate subjects, text overlays, logos and watermarks.",
      "USER'S COMPLETE ORIGINAL PROMPT (preserve all details):\n"+source
    ].join("\n\n");
  }
  const API_BASE = "https://india-ai-afcy.onrender.com";
  let generationBusy = false;
  let agentBusy = false;
  const agentHistory = [];
  const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
  async function requestJson(url, options={}){
    const response=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||("Server request failed ("+response.status+")."));
    return data;
  }
  async function runAgnesVideo(text){
    if(generationBusy)return;
    if(referenceFile){notify("Agnes text-to-video endpoint अभी reference image upload स्वीकार नहीं करता। Attachment हटाकर text prompt से प्रयास करें।");return;}
    const selected=$("flowModel").value;
    if(selected && selected!=="agnes-video-2.5-flash"){
      notify("अभी केवल Agnes Video 2.5 Flash वास्तविक API से जुड़ा है। Model में Agnes चुनें।");return;
    }
    const requestedSeconds=Number($("durationRange").value);
    const seconds=Math.min(12,Math.max(4,requestedSeconds));
    if(requestedSeconds>12)notify("Agnes एक बार में अधिकतम 12 सेकंड बनाता है। इस अनुरोध के लिए 12 सेकंड भेजे जा रहे हैं।");
    generationBusy=true;
    const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
    let statusMessage=null;
    try{
      statusMessage=addMessage("Agnes को वीडियो अनुरोध भेजा जा रहा है…","assistant");
      const created=await requestJson(API_BASE+"/api/agnes/videos",{method:"POST",body:JSON.stringify({prompt:text,seconds,aspect_ratio:ratio})});
      if(!created.videoId)throw new Error("Agnes ने वीडियो task ID नहीं लौटाई।");
      notify("वीडियो अनुरोध स्वीकार हुआ। अब generation status जाँचा जा रहा है…");
      statusMessage.textContent="वीडियो बन रहा है… Task: "+created.videoId;
      const deadline=Date.now()+10*60*1000;
      while(Date.now()<deadline){
        await wait(5000);
        const state=await requestJson(API_BASE+"/api/agnes/videos/"+encodeURIComponent(created.videoId));
        const current=String(state.status||"processing").toLowerCase();
        const progress=Number.isFinite(Number(state.progress))?Math.max(0,Math.min(100,Number(state.progress))):null;
        statusMessage.textContent="वीडियो बन रहा है… "+(progress===null?current:progress+"% complete");
        if(["completed","complete","success","succeeded","finished"].includes(current)){
          if(!state.videoUrl)throw new Error("Agnes ने task पूरा किया, लेकिन video URL नहीं मिला।");
          addMedia(state.videoUrl,"video");
          statusMessage.textContent="वीडियो सफलतापूर्वक तैयार हो गया। नीचे Play और Download करें।";
          notify("वीडियो तैयार है।");
          return;
        }
        if(["failed","error","cancelled","canceled"].includes(current))throw new Error(state.error||"Agnes वीडियो जनरेशन असफल हुई।");
      }
      throw new Error("वीडियो अभी बन रहा है। 10 मिनट बाद Task ID "+created.videoId+" से status दोबारा जाँचें।");
    }catch(error){
      const message=error.message||"वीडियो जनरेशन नहीं हो सकी।";
      if(statusMessage)statusMessage.textContent="Generation error: "+message;
      notify(message);
    }finally{
      generationBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
    }
  }
  async function runMiniMaxVideo(text){
    if(generationBusy)return;
    if(referenceFile){notify("MiniMax के पहले कनेक्शन में अभी text-to-video उपलब्ध है। Reference image हटाकर फिर कोशिश करें।");return;}
    generationBusy=true;
    const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
    let statusMessage=null;
    try{
      statusMessage=addMessage("MiniMax को वीडियो अनुरोध भेजा जा रहा है…","assistant");
      const created=await requestJson(API_BASE+"/api/minimax/videos",{method:"POST",body:JSON.stringify({prompt:text})});
      if(!created.predictionId)throw new Error("MiniMax ने prediction ID नहीं लौटाई।");
      statusMessage.textContent="MiniMax वीडियो बना रहा है…";
      notify("MiniMax वीडियो जनरेशन शुरू हुई।");
      const deadline=Date.now()+12*60*1000;
      while(Date.now()<deadline){
        await wait(5000);
        const state=await requestJson(API_BASE+"/api/minimax/videos/"+encodeURIComponent(created.predictionId));
        const current=String(state.status||"processing").toLowerCase();
        statusMessage.textContent="MiniMax वीडियो बन रहा है… स्थिति: "+current;
        if(current==="succeeded"){
          if(!state.videoUrl)throw new Error("MiniMax ने task पूरा किया, लेकिन वीडियो URL नहीं मिला।");
          addMedia(state.videoUrl,"video");
          statusMessage.textContent="MiniMax वीडियो तैयार है। नीचे Play और Download करें।";
          notify("MiniMax वीडियो तैयार है।");
          return;
        }
        if(["failed","canceled"].includes(current))throw new Error(state.error||"MiniMax वीडियो जनरेशन असफल हुई।");
      }
      throw new Error("वीडियो अभी बन रहा है। कुछ देर बाद फिर status जाँचें।");
    }catch(error){
      const message=error.message||"MiniMax वीडियो जनरेशन नहीं हो सकी।";
      if(statusMessage)statusMessage.textContent="Generation error: "+message;
      notify(message);
    }finally{
      generationBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
    }
  }
  function isAgentImageRequest(text){
    return /\\b(create|generate|make|draw|design|edit|modify|change|remove|replace|add)\\b.{0,80}\\b(image|photo|picture|portrait|background)\\b|\\b(image|photo|picture|portrait)\\b.{0,80}\\b(create|generate|make|draw|design|edit|modify|change|remove|replace|add)\\b|फोटो|तस्वीर|चित्र|इमेज|बैकग्राउंड बदल|फोटो बदल|फोटो एडिट|तस्वीर एडिट|फोटो बनाओ|फोटो बना|इमेज बनाओ|इमेज बना/i.test(text);
  }
  async function runAgentImage(promptText){
    const body={prompt:promptText};
    if(referenceFile){
      const imageData=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");
        reader.onerror=()=>reject(new Error("अपलोड की हुई फोटो पढ़ी नहीं जा सकी।"));
        reader.readAsDataURL(referenceFile);
      });
      body.imageData=imageData;
      body.mimeType=referenceFile.type;
    }
    const result=await requestJson(API_BASE+"/api/image",{method:"POST",body:JSON.stringify(body)});
    if(!result.url)throw new Error("Image API ने फोटो URL नहीं लौटाया।");
    const imageUrl=new URL(result.url,API_BASE).href;
    addMedia(imageUrl,"image");
    return imageUrl;
  }
  async function sendPrompt(){
    const text=prompt.value.trim();if(!text){notify("पहले अपना prompt लिखें।");prompt.focus();return;}
    addMessage(text,"user");prompt.value="";notify("");
    const model=$("flowModel").value;
    const finalPrompt=mode==="video"?buildVideoPrompt(text):text;
    if(mode==="video")addMessage("आपके प्रॉम्प्ट के अनुसार वीडियो सेटिंग अपने-आप चुनी गई हैं।","assistant");
    if(mode==="agent"){
      if(agentBusy)return;
      agentBusy=true;
      const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
      const wantsImage=isAgentImageRequest(text)||Boolean(referenceFile);
      const thinking=addMessage(wantsImage?"आपके निर्देश के अनुसार फोटो तैयार/एडिट की जा रही है…":"Gemini Agent जवाब तैयार कर रहा है…","assistant");
      agentHistory.push({role:"user",content:text});
      try{
        if(wantsImage){
          await runAgentImage(text);
          thinking.textContent=referenceFile?"आपकी अपलोड की हुई फोटो निर्देशों के अनुसार एडिट हो गई।":"आपकी नई फोटो तैयार हो गई।";
          agentHistory.push({role:"assistant",content:"फोटो तैयार कर दी गई है।"});
          notify("फोटो तैयार है।");
        }else{
          const recent=agentHistory.slice(-12);
          const conversation=recent.map(item=>(item.role==="user"?"यूज़र":"INDIA AI Agent")+": "+item.content).join("\n\n");
          const agentPrompt="तुम INDIA AI के मददगार AI Agent हो। यूज़र से स्वाभाविक हिंदी या अंग्रेज़ी में बातचीत करो और उसी भाषा में जवाब दो। वीडियो प्रॉम्प्ट, कहानी, सीन, डायलॉग, कैमरा निर्देश, क्रिएटिव लेखन और सामान्य सवालों में मदद करो। यूज़र के निर्देशों का पालन करो, अनावश्यक सेटिंग या विकल्प मत थोपो। यदि यूज़र वीडियो प्रॉम्प्ट माँगे तो एक स्पष्ट, पूरा और सीधे इस्तेमाल करने योग्य प्रॉम्प्ट दो। यदि यूज़र फोटो बनवाना या एडिट करवाना चाहता है तो फोटो बनाने/एडिट करने का काम करने के लिए कहो; फोटो बनने का दावा तभी करो जब वह वास्तव में बनी हो। बातचीत का संदर्भ बनाए रखो.\n\nबातचीत:\n"+conversation+"\n\nINDIA AI Agent का अगला जवाब:";
          const result=await requestJson(API_BASE+"/api/text",{method:"POST",body:JSON.stringify({prompt:agentPrompt})});
          const answer=String(result.text||"").trim();
          if(!answer)throw new Error("Gemini से खाली जवाब मिला। फिर कोशिश करें।");
          thinking.textContent=answer;
          agentHistory.push({role:"assistant",content:answer});
          notify("जवाब तैयार है।");
        }
      }catch(error){
        agentHistory.pop();
        thinking.textContent="Agent error: "+(error.message||"जवाब नहीं मिल सका।");
        notify(error.message||"Agent काम पूरा नहीं कर पाया।");
      }finally{
        agentBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
      }
      return;
    }
    if(mode==="image"){
      const imageStatus=addMessage(referenceFile?"अपलोड की हुई फोटो एडिट की जा रही है…":"नई फोटो बनाई जा रही है…","assistant");
      const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
      try{
        await runAgentImage(text);
        imageStatus.textContent=referenceFile?"फोटो सफलतापूर्वक एडिट हो गई।":"फोटो सफलतापूर्वक बन गई।";
        notify("फोटो तैयार है।");
      }catch(error){
        imageStatus.textContent="Image error: "+(error.message||"फोटो नहीं बन सकी।");
        notify(error.message||"फोटो नहीं बन सकी।");
      }finally{
        send.disabled=false;send.removeAttribute("aria-busy");
      }
      return;
    }
    if(model==="minimax-video-01"){await runMiniMaxVideo(finalPrompt);return;}
    if(!model || model==="agnes-video-2.5-flash"){await runAgnesVideo(finalPrompt);return;}
    notify("यह मॉडल अभी वास्तविक API से कनेक्ट नहीं है। Agnes या MiniMax चुनें।");
  }
  $("generateButton").addEventListener("click",sendPrompt);
  prompt.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendPrompt();}});
  setMode("video");setWorkspace("agents");
})();
