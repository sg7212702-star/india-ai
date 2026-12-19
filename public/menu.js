/* INDIA AI navigation and local conversation history. */
(() => {
  "use strict";
  const byId=id=>document.getElementById(id);
  const CHAT_PREFIX="india-ai-chat-feed-v1-";
  const HISTORY_KEY="india-ai-chat-history-v1";
  const LAST_MODE_KEY="india-ai-last-chat-mode-v1";
  const modes=["image","video","agent"];
  const modeLabel=m=>m==="agent"?"Agent":m==="image"?"Image":"Video";
  const readHistory=()=>{try{const v=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");return Array.isArray(v)?v:[];}catch(_){return [];}};
  const writeHistory=list=>{try{localStorage.setItem(HISTORY_KEY,JSON.stringify(list.slice(0,60)));return true;}catch(_){return false;}};
  const ready=()=>{
    const menu=byId("appMenu"),shade=byId("menuBackdrop"),trigger=byId("historyButton");
    if(!menu||!shade||!trigger||menu.dataset.controllerReady==="yes")return;
    menu.dataset.controllerReady="yes";
    const rootMarkup=menu.innerHTML;
    const pages={
      history:{icon:"◷",title:"Chat History",sub:"आपकी पिछली बातचीत",body:"",action:"नई चैट शुरू करें",next:"new-chat"},
      creations:{icon:"▣",title:"My Creations",sub:"आपकी AI Creations · नवीनतम पहले",body:"INDIA AI में बनाई गई आपकी सभी सेव की गई Creations यहाँ दिखाई देंगी।",action:"Video Studio खोलें",next:"go-create"},
      account:{icon:"◉",title:"My Account",sub:"आपकी प्रोफ़ाइल",body:"अकाउंट स्क्रीन का Firebase authentication अभी इस नए चैट इंटरफ़ेस से जोड़ा नहीं गया है।",action:"Studio पर वापस जाएँ",next:"back"},
      help:{icon:"?",title:"Help & Support",sub:"INDIA AI का इस्तेमाल कैसे करें",body:"1. Image या Video मोड चुनें।\n2. अपना prompt लिखें।\n3. Reference फोटो जोड़ें या मॉडल चुनें।\n4. Settings में ratio, resolution और duration सेट करें।\n5. Generate दबाएँ।\n\nअसली generation के लिए secure model API और backend worker जरूरी हैं।",action:"मेनू पर वापस जाएँ",next:"back"},
      about:{icon:"ⓘ",title:"About INDIA AI",sub:"CREATE STUDIO",body:"INDIA AI एक AI creation studio है, जहाँ आप images और videos बना सकते हैं।\n\nDeveloper Details\nDeveloper Name: S Gaming\nDeveloped By: S Gaming\nApp Name: INDIA AI\nCopyright © 2026 S Gaming",action:"मेनू पर वापस जाएँ",next:"back"}
    };
    const close=()=>{menu.classList.remove("open");menu.style.visibility="";menu.style.transform="";menu.setAttribute("aria-hidden","true");shade.hidden=true;document.body.classList.remove("menu-open");};
    const open=()=>{menu.hidden=false;shade.hidden=false;menu.classList.add("open");menu.style.visibility="visible";menu.style.transform="translateX(0)";menu.setAttribute("aria-hidden","false");document.body.classList.add("menu-open");};
    const showRoot=()=>{menu.innerHTML=rootMarkup;};
    const archiveCurrent=()=>{
      const mode=modes.find(m=>document.querySelector('#flowApp [data-mode="'+m+'"].active'))||localStorage.getItem(LAST_MODE_KEY)||"video";
      const messages=byId("chatMessages"),welcome=byId("chatWelcome"),track=byId("visualSuggestionsTrack"),visual=byId("visualSuggestions"),title=byId("visualSuggestionsTitle");
      let previous={};try{previous=JSON.parse(localStorage.getItem(CHAT_PREFIX+mode)||"{}")||{};}catch(_){}
      const html=messages?messages.innerHTML:(previous.html||"");
      if(!html.trim()&&!previous.html)return null;
      const box=document.createElement("div");box.innerHTML=html;
      const first=box.querySelector(".user-message .message-text");
      const titleText=(first?.textContent||"").trim().slice(0,90)||"नई बातचीत";
      const item={id:"chat-"+Date.now()+"-"+Math.random().toString(36).slice(2,7),mode,title:titleText,createdAt:Date.now(),html, welcomeHidden:welcome?welcome.hidden:!!previous.welcomeHidden,suggestionsHidden:visual?visual.hidden:previous.suggestionsHidden!==false,suggestionsHTML:track?track.innerHTML:(previous.suggestionsHTML||""),suggestionsTitle:title?title.textContent:(previous.suggestionsTitle||""),agentTurns:Array.isArray(previous.agentTurns)?previous.agentTurns.slice(-30):[]};
      const list=readHistory();list.unshift(item);
      if(!writeHistory(list)){alert("ब्राउज़र की storage भर गई है। पुरानी चैट सेव नहीं हो सकी।");return null;}
      return item;
    };
    const renderHistory=container=>{
      const list=readHistory();
      const activeMode=modes.find(m=>document.querySelector('#flowApp [data-mode="'+m+'"].active'))||localStorage.getItem(LAST_MODE_KEY)||"video";
      let saved={};try{saved=JSON.parse(localStorage.getItem(CHAT_PREFIX+activeMode)||"{}")||{};}catch(_){}
      const liveMessages=byId("chatMessages");
      const liveHtml=liveMessages&&liveMessages.innerHTML.trim()?liveMessages.innerHTML:(saved.html||"");
      if(liveHtml.trim()){
        const preview=document.createElement("div");preview.innerHTML=liveHtml;
        const first=preview.querySelector(".user-message .message-text");
        list.unshift({id:"__current__"+activeMode,mode:activeMode,title:(first?.textContent||"").trim().slice(0,90)||"चल रही बातचीत",createdAt:Date.now(),html:liveHtml,welcomeHidden:byId("chatWelcome")?byId("chatWelcome").hidden:!!saved.welcomeHidden,suggestionsHidden:byId("visualSuggestions")?byId("visualSuggestions").hidden:saved.suggestionsHidden!==false,suggestionsHTML:byId("visualSuggestionsTrack")?byId("visualSuggestionsTrack").innerHTML:(saved.suggestionsHTML||""),suggestionsTitle:byId("visualSuggestionsTitle")?byId("visualSuggestionsTitle").textContent:(saved.suggestionsTitle||""),current:true});
      }
      container.textContent="";
      if(!list.length){const empty=document.createElement("div");empty.textContent="अभी कोई पुरानी बातचीत सेव नहीं है। बातचीत करने के बाद New Chat दबाएँ—वह यहाँ सुरक्षित हो जाएगी।";empty.style.cssText="padding:18px;border:1px solid #34353a;border-radius:16px;color:#b7b8bf;line-height:1.6;background:#1a1b1f";container.append(empty);return;}
      list.forEach(item=>{
        const card=document.createElement("article");card.style.cssText="padding:14px;margin:0 0 10px;border:1px solid #34353a;border-radius:16px;background:#1a1b1f";
        const head=document.createElement("div");head.style.cssText="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:8px";
        const tag=document.createElement("span");tag.textContent=(item.current?"अभी जारी · ":"")+modeLabel(item.mode)+" · "+new Date(item.createdAt).toLocaleString();tag.style.cssText="font-size:11px;color:#a7a8b0";
        const del=document.createElement("button");del.type="button";del.textContent="हटाएँ";del.dataset.historyDelete=item.id;del.style.cssText="border:0;background:transparent;color:#c2a4a4;padding:5px 8px";
        head.append(tag,del);
        const name=document.createElement("div");name.textContent=item.title||"बातचीत";name.style.cssText="font-size:14px;line-height:1.45;color:#f2f2f4;white-space:normal;overflow-wrap:anywhere;margin-bottom:12px";
        const actions=document.createElement("div");actions.style.cssText="display:flex;gap:8px";
        const restore=document.createElement("button");restore.type="button";restore.textContent="बातचीत खोलें";restore.dataset.historyOpen=item.id;restore.style.cssText="flex:1;min-height:40px;border:0;border-radius:11px;background:#eeeef1;color:#17181b;font-weight:700";
        actions.append(restore);card.append(head,name,actions);container.append(card);
      });
    };
    const showPage=key=>{
      const p=pages[key];if(!p)return;
      menu.innerHTML='<div class="menu-head"><button class="menu-back" type="button" data-menu-action="back">‹ <span>MENU</span></button><button class="menu-close" type="button" data-menu-action="close" aria-label="Close menu">×</button></div><section class="menu-page"><div class="menu-page-icon">'+p.icon+'</div><h2>'+p.title+'</h2><p class="menu-page-sub">'+p.sub+'</p><div class="menu-page-note"></div><button class="menu-page-action" type="button" data-menu-action="'+p.next+'"><span>'+p.action+'</span><span>→</span></button></section><div class="menu-version"><span class="version-dot"></span> INDIA AI <span>CREATE STUDIO</span><b>PREVIEW</b></div>';
      const note=menu.querySelector(".menu-page-note");
      if(key==="history")renderHistory(note);else note.textContent=p.body;
      if(key==="creations")document.dispatchEvent(new CustomEvent("india-ai:open-library",{detail:{kind:key,container:note}}));
    };
    trigger.addEventListener("click",e=>{e.preventDefault();showRoot();open();});
    // Close the drawer with a deliberate right-swipe gesture.
    // Track pointerup on document so the gesture still completes if the
    // finger leaves the drawer before being released.
    let swipeStart=null;
    menu.style.touchAction="pan-y";
    menu.addEventListener("pointerdown",event=>{
      if(!menu.classList.contains("open")||event.isPrimary===false)return;
      swipeStart={id:event.pointerId,x:event.clientX,y:event.clientY};
    },{passive:true});
    document.addEventListener("pointerup",event=>{
      if(!swipeStart||event.pointerId!==swipeStart.id)return;
      const dx=event.clientX-swipeStart.x,dy=event.clientY-swipeStart.y;
      swipeStart=null;
      if(dx>65&&dx>Math.abs(dy)*1.25)close();
    },{passive:true});
    document.addEventListener("pointercancel",event=>{
      if(swipeStart&&event.pointerId===swipeStart.id)swipeStart=null;
    },{passive:true});
    shade.addEventListener("click",close);
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.classList.contains("open"))close();});
    // Android/device Back should dismiss the open drawer first, not leave Studio.
    // Capture the popstate before the landing-page navigation handler sees it.
    window.addEventListener("popstate",event=>{
      if(!menu.classList.contains("open"))return;
      event.stopImmediatePropagation();
      event.preventDefault();
      const state=history.state&&typeof history.state==="object"?history.state:{};
      history.pushState({...state,indiaAiView:"studio"}, "", location.href);
      close();
    },true);
    menu.addEventListener("click",e=>{
      const historyOpen=e.target.closest("[data-history-open]");
      if(historyOpen){
        if(historyOpen.dataset.historyOpen.startsWith("__current__")){close();return;}
        const item=readHistory().find(x=>x.id===historyOpen.dataset.historyOpen);if(!item)return;
        try{localStorage.setItem(CHAT_PREFIX+item.mode,JSON.stringify({html:item.html,welcomeHidden:item.welcomeHidden,suggestionsHidden:item.suggestionsHidden,suggestionsHTML:item.suggestionsHTML,suggestionsTitle:item.suggestionsTitle,agentTurns:Array.isArray(item.agentTurns)?item.agentTurns:[]}));localStorage.setItem(LAST_MODE_KEY,item.mode);}catch(_){alert("यह बातचीत खोलने के लिए पर्याप्त storage उपलब्ध नहीं है।");return;}
        close();document.dispatchEvent(new CustomEvent("india-ai:restore-chat",{detail:{mode:item.mode,agentTurns:item.agentTurns||[]}}));return;
      }
      const historyDelete=e.target.closest("[data-history-delete]");
      if(historyDelete){writeHistory(readHistory().filter(x=>x.id!==historyDelete.dataset.historyDelete));renderHistory(menu.querySelector(".menu-page-note"));return;}
      const button=e.target.closest("button[data-menu-action],#closeAppMenu");if(!button||!menu.contains(button))return;
      e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
      const action=button.id==="closeAppMenu"?"close":button.getAttribute("data-menu-action");
      if(action==="close"){close();return;}
      if(action==="back"){showRoot();return;}
      if(action==="new-chat"){
        archiveCurrent();
        const mode=modes.find(m=>document.querySelector('#flowApp [data-mode="'+m+'"].active'))||"video";
        const messages=byId("chatMessages");if(messages)messages.replaceChildren();
        const welcome=byId("chatWelcome");if(welcome)welcome.hidden=false;
        const track=byId("visualSuggestionsTrack");if(track)track.replaceChildren();
        const visual=byId("visualSuggestions");if(visual)visual.hidden=true;
        try{localStorage.setItem(CHAT_PREFIX+mode,JSON.stringify({html:"",welcomeHidden:false,suggestionsHidden:true,suggestionsHTML:"",suggestionsTitle:"",agentTurns:[]}));}catch(_){}
        document.dispatchEvent(new CustomEvent("india-ai:new-chat",{detail:{mode}}));
        const prompt=byId("flowPrompt");close();if(prompt){prompt.value="";prompt.focus();}return;
      }
      if(action==="settings"){close();const panel=byId("settingsSheet");if(panel){panel.hidden=false;panel.scrollIntoView({block:"nearest",behavior:"smooth"});}return;}
      if(action==="go-create"||action==="go-image"){const mode=action==="go-image"?"image":"video";const modeButton=document.querySelector('#flowApp .mode-chip[data-mode="'+mode+'"]');close();if(modeButton)modeButton.click();const prompt=byId("flowPrompt");if(prompt)prompt.focus();return;}
      if(pages[action])showPage(action);
    },true);
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ready,{once:true});else ready();
})();