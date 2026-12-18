/* Unified chat composer, settings, attachment, voice input and in-chat media preview. */
import {createLocalMediaStore,fetchGeneratedMedia} from "./local-media-store.js";
const localMediaStore=createLocalMediaStore();
(() => {
  const $ = id => document.getElementById(id);
  const app = $("flowApp");
  if (!app) return;
  let mode="video", workspace="agents", ratio="9:16", quality="720p", count=1, referenceFile=null, referenceUrl="";
  let animateSourceImageUrl="";
  const prompt=$("flowPrompt"), thread=$("chatThread"), messages=$("chatMessages"), sheet=$("settingsSheet"), status=$("composerStatus");
  // Keep each creation mode in its own live DOM fragment. Moving nodes (rather than
  // rebuilding HTML) preserves media previews and their existing event handlers.
  const modeChatStates={
    image:{fragment:document.createDocumentFragment(),welcomeHidden:false,suggestionsHidden:true,suggestionsHTML:"",suggestionsTitle:""},
    video:{fragment:document.createDocumentFragment(),welcomeHidden:false,suggestionsHidden:true,suggestionsHTML:"",suggestionsTitle:""},
    agent:{fragment:document.createDocumentFragment(),welcomeHidden:false,suggestionsHidden:true,suggestionsHTML:"",suggestionsTitle:""}
  };
  const CHAT_STORAGE_PREFIX="india-ai-chat-feed-v1-";
  const LAST_MODE_KEY="india-ai-last-chat-mode-v1";
  const scrollBottom=()=>{thread.scrollTop=thread.scrollHeight;};
  const visualSuggestions=$("visualSuggestions"), visualTrack=$("visualSuggestionsTrack"), visualTitle=$("visualSuggestionsTitle");
  function restoreSavedModeChats(){
    try{
      for(const name of Object.keys(modeChatStates)){
        const saved=JSON.parse(localStorage.getItem(CHAT_STORAGE_PREFIX+name)||"null");
        if(!saved||typeof saved!=="object")continue;
        const template=document.createElement("template");
        template.innerHTML=typeof saved.html==="string"?saved.html:"";
        modeChatStates[name].fragment.append(...template.content.childNodes);
        modeChatStates[name].welcomeHidden=!!saved.welcomeHidden;
        modeChatStates[name].suggestionsHidden=saved.suggestionsHidden!==false;
        modeChatStates[name].suggestionsHTML=typeof saved.suggestionsHTML==="string"?saved.suggestionsHTML:"";
        modeChatStates[name].suggestionsTitle=typeof saved.suggestionsTitle==="string"?saved.suggestionsTitle:"";
      }
      const last=localStorage.getItem(LAST_MODE_KEY);
      if(Object.prototype.hasOwnProperty.call(modeChatStates,last))mode=last;
    }catch(_){notify("पुरानी चैट लोड नहीं हो सकी।");}
  }
  function persistModeChat(name=mode){
    const state=modeChatStates[name];if(!state)return;
    try{
      let html;
      if(name===mode)html=messages.innerHTML;
      else{const wrapper=document.createElement("div");wrapper.append(state.fragment.cloneNode(true));html=wrapper.innerHTML;}
      if(name===mode){state.welcomeHidden=$("chatWelcome").hidden;state.suggestionsHidden=visualSuggestions.hidden;state.suggestionsHTML=visualTrack.innerHTML;state.suggestionsTitle=visualTitle.textContent;}
      localStorage.setItem(CHAT_STORAGE_PREFIX+name,JSON.stringify({html,welcomeHidden:state.welcomeHidden,suggestionsHidden:state.suggestionsHidden,suggestionsHTML:state.suggestionsHTML,suggestionsTitle:state.suggestionsTitle}));
    }catch(_){notify("इस browser की storage भर गई है। पुरानी चैट हटाए बिना नई चैट सेव नहीं हो सकी।");}
  }
  let chatSaveTimer=null;
  function scheduleModeChatSave(){window.clearTimeout(chatSaveTimer);chatSaveTimer=window.setTimeout(()=>persistModeChat(mode),250);}
  function attachRestoredChatActions(){
    messages.querySelectorAll(".result-save-local").forEach(button=>{button.disabled=true;button.textContent="Saved status in My Creations";});
  }
  messages.addEventListener("click",event=>{
    const copy=event.target.closest(".message-copy");
    if(copy){const body=copy.parentElement&&copy.parentElement.querySelector(".message-text");if(body)copyText(body.textContent,copy);return;}
    const linkCopy=event.target.closest("button");
    if(linkCopy&&linkCopy.textContent.trim()==="Copy link"){const card=linkCopy.closest(".chat-result");const media=card&&card.querySelector("img,video");if(media)copyText(media.currentSrc||media.src,linkCopy);}
    const animate=event.target.closest(".result-animate-button");
    if(animate){const card=animate.closest(".chat-result");const media=card&&card.querySelector("img");if(media){animateSourceImageUrl=media.currentSrc||media.src;setMode("video");prompt.focus();notify("अब नीचे इसी फोटो के लिए animation prompt लिखें।");}}
  });
  messages.addEventListener("contextmenu",event=>{const userMessage=event.target.closest(".user-message");if(!userMessage)return;event.preventDefault();const body=userMessage.querySelector(".message-text");showUserMessageMenu(userMessage,body?body.textContent:"",event.clientX,event.clientY);});
  visualTrack.addEventListener("click",event=>{const card=event.target.closest(".visual-suggestion-card");if(!card)return;const promptText=card.dataset.promptText||"";if(!promptText)return;prompt.value="मेरी चल रही बातचीत/कहानी के अनुसार "+promptText+" की एक शानदार, हाई-क्वालिटी 3D सिनेमैटिक फोटो बनाओ। कहानी के पात्रों और उनके लुक की निरंतरता बनाए रखो।";setMode("agent");prompt.focus();notify("सुझाव चुना गया है। भेजने के लिए ↑ दबाएँ।");});
  const visualSets=[
    {test:/जंगल|वन|शेर|बाघ|हाथी|लोमड़ी|भेड़िया|पक्षी|जानवर|lion|tiger|forest|jungle|animal/i,title:"आपकी कहानी के जंगल वाले दृश्य",items:[
      ["घना रहस्यमयी जंगल","https://images.unsplash.com/photo-1448375240586-882707db888b?w=520&auto=format&fit=crop&q=82","जंगल का सिनेमैटिक दृश्य"],
      ["शेर का क्लोज सीन","https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=520&auto=format&fit=crop&q=82","शेर का दमदार सिनेमैटिक दृश्य"],
      ["पहाड़ी रास्ता","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=520&auto=format&fit=crop&q=82","पहाड़ी रास्ते पर अगला दृश्य"],
      ["नदी किनारे का सीन","https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?w=520&auto=format&fit=crop&q=82","जंगल की नदी का दृश्य"]]},
    {test:/राजा|रानी|महल|किला|युद्ध|तलवार|योद्धा|king|castle|warrior|sword/i,title:"कहानी के शाही और एक्शन दृश्य",items:[
      ["भव्य किला","https://images.unsplash.com/photo-1520637836862-4d197d17c50a?w=520&auto=format&fit=crop&q=82","किले का सिनेमैटिक दृश्य"],
      ["युद्ध का मैदान","https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=520&auto=format&fit=crop&q=82","युद्धभूमि का दृश्य"],
      ["रहस्यमयी महल","https://images.unsplash.com/photo-1511818966892-d7d671e672a2?w=520&auto=format&fit=crop&q=82","महल का अगला दृश्य"],
      ["पहाड़ी किला","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=520&auto=format&fit=crop&q=82","किले के आसपास का दृश्य"]]},
    {test:/अंतरिक्ष|रोबोट|भविष्य|साइंस|स्पेस|ग्रह|space|robot|future|sci.?fi/i,title:"आपके आइडिया के साइंस-फिक्शन दृश्य",items:[
      ["अंतरिक्ष स्टेशन","https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=520&auto=format&fit=crop&q=82","अंतरिक्ष स्टेशन का दृश्य"],
      ["दूर का ग्रह","https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=520&auto=format&fit=crop&q=82","दूर ग्रह का सिनेमैटिक दृश्य"],
      ["भविष्य का शहर","https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=520&auto=format&fit=crop&q=82","फ्यूचरिस्टिक शहर का दृश्य"],
      ["टेक्नोलॉजी लैब","https://images.unsplash.com/photo-1518770660439-4636190af475?w=520&auto=format&fit=crop&q=82","हाई-टेक लैब का दृश्य"]]},
    {test:/गेम|game|योद्धा|फाइट|लड़ाई|ओपन.?वर्ल्ड|मैप|गेमिंग/i,title:"आपके गेम के कॉन्सेप्ट फोटो",items:[
      ["ओपन वर्ल्ड मैप","https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=520&auto=format&fit=crop&q=82","ओपन-वर्ल्ड गेम मैप का कॉन्सेप्ट"],
      ["प्राचीन युद्धभूमि","https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=520&auto=format&fit=crop&q=82","गेम की युद्धभूमि"],
      ["पहाड़ी गेम वर्ल्ड","https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=520&auto=format&fit=crop&q=82","गेम का पहाड़ी वातावरण"],
      ["रहस्यमयी जंगल मैप","https://images.unsplash.com/photo-1448375240586-882707db888b?w=520&auto=format&fit=crop&q=82","गेम का जंगल मैप"]]},
    {test:/प्यार|दोस्ती|परिवार|दादा|दादी|बच्चा|बचाव|मदद|गांव|village|family|friend|love/i,title:"कहानी के भावनात्मक दृश्य",items:[
      ["गांव की सुबह","https://images.unsplash.com/photo-1470770841072-f978cf4d019e?w=520&auto=format&fit=crop&q=82","गांव की सुबह का दृश्य"],
      ["बारिश का दृश्य","https://images.unsplash.com/photo-1501691223387-dd0500403074?w=520&auto=format&fit=crop&q=82","बारिश में भावनात्मक दृश्य"],
      ["सूर्यास्त का रास्ता","https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=520&auto=format&fit=crop&q=82","सूर्यास्त का दृश्य"],
      ["घर का आंगन","https://images.unsplash.com/photo-1510798831971-661eb04b3739?w=520&auto=format&fit=crop&q=82","घर और परिवार का दृश्य"]]}
  ];
  const storyVisualSet={title:"आपकी कहानी के अगले सीन के फोटो",items:[
    ["कहानी की लोकेशन","https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=520&auto=format&fit=crop&q=82","कहानी की मुख्य लोकेशन का सिनेमैटिक दृश्य"],
    ["मुख्य किरदार","https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=520&auto=format&fit=crop&q=82","कहानी के मुख्य किरदार का 3D कैरेक्टर कॉन्सेप्ट"],
    ["अगला एक्शन सीन","https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=520&auto=format&fit=crop&q=82","कहानी का अगला रोमांचक एक्शन सीन"],
    ["भावनात्मक पल","https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=520&auto=format&fit=crop&q=82","कहानी का भावनात्मक सिनेमैटिक पल"]]};
  const defaultVisualSet={title:"आप क्या बनाना चाहते हैं?",items:[
    ["कहानी का मुख्य दृश्य","https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=520&auto=format&fit=crop&q=82","कहानी का सिनेमैटिक मुख्य दृश्य"],
    ["काल्पनिक दुनिया","https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=520&auto=format&fit=crop&q=82","एक शानदार काल्पनिक दुनिया"],
    ["एक्शन सीन","https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=520&auto=format&fit=crop&q=82","कहानी का एक्शन दृश्य"],
    ["नया कैरेक्टर","https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=520&auto=format&fit=crop&q=82","कहानी के लिए नया कैरेक्टर"]]};
  let visualSuggestionCycle=0;
  function updateVisualSuggestions(latestText){
    const historyText=agentHistory.slice(-6).map(x=>x.content).join(" ");
    const combinedText=latestText+" "+historyText;
    const storyContext=/कहानी|स्टोरी|स्क्रिप्ट|सीन|दृश्य|पात्र|किरदार|story|script|scene|character/i.test(combinedText);
    const matched=visualSets.find(item=>item.test.test(latestText))||visualSets.find(item=>item.test.test(historyText));
    const baseSet=matched||(storyContext?storyVisualSet:defaultVisualSet);
    const cycle=visualSuggestionCycle++;
    const angleIdeas=["नया वाइड-एंगल कैमरा दृश्य","ड्रोन कैमरा से ऊपर का दृश्य","लो-एंगल सिनेमैटिक दृश्य","रात का नया सिनेमैटिक दृश्य","बारिश और धुंध वाला नया दृश्य","क्लोज-अप डिटेल दृश्य"];
    const photoPool=[...new Set([...visualSets.flatMap(set=>set.items.map(item=>item[1])),...storyVisualSet.items.map(item=>item[1]),...defaultVisualSet.items.map(item=>item[1])])];
    const items=baseSet.items.map(([label,src,promptText],index)=>{
      const idea=angleIdeas[(cycle+index)%angleIdeas.length];
      // Keep each photo matched to the actual suggestion instead of rotating unrelated stock photos.
      return [label,src,promptText+"; "+idea];
    });
    const shift=cycle%items.length;
    const rotated=items.slice(shift).concat(items.slice(0,shift));
    visualTitle.textContent=baseSet.title+" · नए विजुअल आइडिया";
    visualTrack.replaceChildren();
    rotated.forEach(([label,src,promptText])=>{
      const button=document.createElement("button");button.type="button";button.className="visual-suggestion-card";
      button.setAttribute("aria-label",label);
      const img=document.createElement("img");img.src=src;img.alt="";img.loading="lazy";
      const caption=document.createElement("span");caption.textContent=label;
      button.append(img,caption);
      button.dataset.promptText=promptText;
      visualTrack.appendChild(button);
    });
    visualSuggestions.hidden=false;
  }
  const notify=message=>{status.textContent=message;};
  async function copyText(value,button){
    const text=String(value||"");
    try{
      if(navigator.clipboard&&window.isSecureContext) await navigator.clipboard.writeText(text);
      else{
        const field=document.createElement("textarea");field.value=text;field.style.position="fixed";field.style.opacity="0";
        document.body.appendChild(field);field.select();
        const ok=document.execCommand("copy");field.remove();if(!ok)throw new Error("Copy failed");
      }
      if(button){const old=button.textContent;button.textContent="Copied ✓";window.setTimeout(()=>button.textContent=old,1400);}
      notify("कॉपी हो गया।");
    }catch{notify("कॉपी नहीं हो सका। टेक्स्ट को चुनकर कॉपी करें।");}
  }
  function appendFormattedInline(parent,text){
    const parts=String(text||"").split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    for(const part of parts){
      if(!part)continue;
      let node;
      if(part.startsWith("**")&&part.endsWith("**")){node=document.createElement("strong");node.textContent=part.slice(2,-2);}
      else if(part.startsWith("`")&&part.endsWith("`")){node=document.createElement("code");node.textContent=part.slice(1,-1);}
      else if(part.startsWith("*")&&part.endsWith("*")){node=document.createElement("em");node.textContent=part.slice(1,-1);}
      else{node=document.createTextNode(part);}
      parent.append(node);
    }
  }
  function renderAgentReply(target,content){
    target.replaceChildren();
    const lines=String(content||"").replace(/\r/g,"").split("\n");
    let paragraph=null,list=null,listType="",codeLines=null;
    const flushParagraph=()=>{if(paragraph){target.append(paragraph);paragraph=null;}};
    const flushList=()=>{if(list){target.append(list);list=null;listType="";}};
    const flushCode=()=>{if(codeLines){const pre=document.createElement("pre");const code=document.createElement("code");code.textContent=codeLines.join("\n");pre.append(code);target.append(pre);codeLines=null;}};
    for(const line of lines){
      if(/^\s*```/.test(line)){
        flushParagraph();flushList();
        if(codeLines===null)codeLines=[];
        else flushCode();
        continue;
      }
      if(codeLines!==null){codeLines.push(line);continue;}
      const heading=line.match(/^\s{0,3}(#{1,3})\s+(.+)$/);
      if(heading){flushParagraph();flushList();const h=document.createElement("h"+Math.min(4,Number(heading[1].length)+1));appendFormattedInline(h,heading[2]);target.append(h);continue;}
      const bullet=line.match(/^\s*[-*]\s+(.+)$/);
      const numbered=line.match(/^\s*\d+[.)]\s+(.+)$/);
      if(bullet||numbered){
        flushParagraph();const type=bullet?"ul":"ol";
        if(!list||listType!==type){flushList();list=document.createElement(type);listType=type;}
        const item=document.createElement("li");appendFormattedInline(item,(bullet||numbered)[1]);list.append(item);continue;
      }
      if(!line.trim()){flushParagraph();flushList();continue;}
      flushList();if(!paragraph)paragraph=document.createElement("p");else paragraph.append(document.createTextNode(" "));
      appendFormattedInline(paragraph,line.trim());
    }
    flushParagraph();flushList();flushCode();
  }
  function showUserMessageMenu(message, text, x, y){
    document.querySelector(".user-message-menu")?.remove();
    const menu=document.createElement("div");menu.className="user-message-menu";
    const addAction=(label,action)=>{
      const button=document.createElement("button");button.type="button";button.textContent=label;
      button.addEventListener("click",()=>{
        menu.remove();
        if(action==="copy")copyText(text);
        if(action==="edit"){prompt.value=text;prompt.focus();message.remove();}
        if(action==="delete"){
          message.remove();
          if(mode==="agent"){
            for(let i=agentHistory.length-1;i>=0;i--){
              if(agentHistory[i].role==="user"&&agentHistory[i].content===text){agentHistory.splice(i,1);break;}
            }
            persistAgentMemory();
          }
          notify("आपका मैसेज डिलीट हो गया।");
        }
      });
      menu.appendChild(button);
    };
    addAction("✎  Edit","edit");addAction("⧉  Copy","copy");addAction("⌫  Delete","delete");
    document.body.appendChild(menu);
    const left=Math.max(8,Math.min(x,window.innerWidth-menu.offsetWidth-8));
    const top=Math.max(8,Math.min(y,window.innerHeight-menu.offsetHeight-8));
    menu.style.left=left+"px";menu.style.top=top+"px";
    const close=e=>{if(!menu.contains(e.target)){menu.remove();document.removeEventListener("pointerdown",close,true);}};
    setTimeout(()=>document.addEventListener("pointerdown",close,true),0);
  }
  const addMessage=(text,kind="user",branded=false,showCopy=true)=>{
    $("chatWelcome").hidden=true;
    const isUser=kind==="user";
    const el=document.createElement("div");el.className="chat-message "+(kind==="assistant"?"assistant":"")+(isUser?" user-message":"");
    const body=document.createElement("div");body.className="message-text";body.textContent=text;
    if(kind==="assistant"&&branded){const brand=document.createElement("span");brand.className="india-ai-inline-brand";const mark=document.createElement("span");mark.className="india-ai-brand-mark";mark.textContent="✦";const name=document.createElement("span");name.className="india-ai-inline-name";name.textContent="INDIA AI";brand.append(mark,name);body.appendChild(brand);}
    el.append(body);
    if(isUser){
      let pressTimer=null,startX=0,startY=0;
      const cancelPress=()=>{if(pressTimer){clearTimeout(pressTimer);pressTimer=null;}};
      el.addEventListener("pointerdown",event=>{
        if(event.pointerType==="mouse"&&event.button!==0)return;
        startX=event.clientX;startY=event.clientY;
        cancelPress();
        pressTimer=setTimeout(()=>{pressTimer=null;showUserMessageMenu(el,text,startX,startY);},550);
      });
      el.addEventListener("pointermove",event=>{
        if(Math.abs(event.clientX-startX)>10||Math.abs(event.clientY-startY)>10)cancelPress();
      });
      ["pointerup","pointercancel","pointerleave"].forEach(name=>el.addEventListener(name,cancelPress));
      el.addEventListener("contextmenu",event=>{event.preventDefault();showUserMessageMenu(el,text,event.clientX,event.clientY);});
    }else if(showCopy){
      const copy=document.createElement("button");copy.type="button";copy.className="message-copy";copy.textContent="Copy";
      copy.addEventListener("click",()=>copyText(body.textContent,copy));el.appendChild(copy);
    }
    messages.appendChild(el);scrollBottom();return el;
  };
  const addMedia=(url,type="video",external=false,labelOverride="",animationUrl="")=>{
    $("chatWelcome").hidden=true;
    const card=document.createElement("article");card.className="chat-result";
    const media=document.createElement(type==="video"?"video":"img");
    media.src=url;
    if(type==="video"){media.controls=true;media.playsInline=true;media.preload="metadata";}
    else media.alt="Generated image";
    card.appendChild(media);
    const footer=document.createElement("div");footer.className="result-footer";
    const label=document.createElement("span");label.textContent=labelOverride||(type==="video"?"Generated video":external?"Generated image · External":"Generated image");
    const link=document.createElement("a");
    if(type==="image"&&external){link.href=url;link.target="_blank";link.rel="noopener";link.download="india-ai-nano-banana.png";}
    else if(type==="image"){const filename=new URL(url).pathname.split("/").pop();link.href=API_BASE+"/api/download/image/"+encodeURIComponent(filename);link.download="india-ai-image.jpg";}
    else{link.href=url;link.download="india-ai-video.mp4";}
    link.textContent="↓ Download";
    const copy=document.createElement("button");copy.type="button";copy.textContent="Copy link";copy.addEventListener("click",()=>copyText(url,copy));
    footer.append(label,link);if(type==="image"){const animate=document.createElement("button");animate.type="button";animate.className="result-animate-button";animate.textContent="✦ Animate";animate.addEventListener("click",()=>{animateSourceImageUrl=animationUrl||url;setMode("video");prompt.placeholder="इस फोटो में क्या मूवमेंट चाहिए? (जैसे: कैमरा धीरे घूमे, किरदार मुस्कुराए…)";prompt.focus();notify("अब नीचे इसी फोटो के लिए animation prompt लिखें।");});footer.appendChild(animate);}footer.append(copy);const saveButton=document.createElement("button");saveButton.type="button";saveButton.className="result-save-local";saveButton.textContent="Saving locally…";saveButton.disabled=true;footer.append(saveButton);card.appendChild(footer);messages.appendChild(card);scrollBottom();(async()=>{try{const blob=await fetchGeneratedMedia(url);await localMediaStore.save(blob,{type,label:labelOverride||(type==="video"?"Generated video":"Generated image"),sourceUrl:url});saveButton.textContent="✓ Saved on this device";saveButton.dataset.saved="true";}catch(error){saveButton.textContent="Save on this device";saveButton.disabled=false;const retry=async()=>{saveButton.disabled=true;saveButton.textContent="Saving…";try{const blob=await fetchGeneratedMedia(url);await localMediaStore.save(blob,{type,label:labelOverride||(type==="video"?"Generated video":"Generated image"),sourceUrl:url});saveButton.textContent="✓ Saved on this device";saveButton.dataset.saved="true";}catch(e){saveButton.textContent="Retry save";saveButton.disabled=false;notify(e.message||"Could not save locally.");}};saveButton.addEventListener("click",retry);notify(error.message||"Generation finished, but local saving failed. You can retry Save.");}})();
  };
  function setMode(next){
    if(!Object.prototype.hasOwnProperty.call(modeChatStates,next))return;
    if(next!==mode){
      persistModeChat(mode);
      const current=modeChatStates[mode];
      current.fragment.append(...Array.from(messages.childNodes));
      current.welcomeHidden=$("chatWelcome").hidden;
      current.suggestionsHidden=visualSuggestions.hidden;
      current.suggestionsHTML=visualTrack.innerHTML;
      current.suggestionsTitle=visualTitle.textContent;
      const target=modeChatStates[next];
      messages.replaceChildren();
      messages.append(target.fragment);
      $("chatWelcome").hidden=target.welcomeHidden;
      visualSuggestions.hidden=target.suggestionsHidden;
      visualTrack.innerHTML=target.suggestionsHTML;
      visualTitle.textContent=target.suggestionsTitle||"आपकी कहानी के लिए सुझाव";
      mode=next;
      try{localStorage.setItem(LAST_MODE_KEY,mode);}catch(_){}
      attachRestoredChatActions();
      scrollBottom();
    }
    app.querySelectorAll("[data-mode]").forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));});
    if(mode==="agent"){prompt.placeholder="अपना सवाल या काम यहाँ लिखें…";}
    else{prompt.placeholder=mode==="image"?"Describe the image you want to create…":referenceFile?"Describe how this image should move…":"What do you want to make?";}
    const imageMode=mode==="image";
    document.dispatchEvent(new CustomEvent("india-ai:modechange",{detail:{mode}}));
    app.querySelectorAll(".video-only-setting").forEach(group=>{group.hidden=imageMode;});
    const settingsHint=app.querySelector(".settings-hint");
    if(settingsHint)settingsHint.textContent=imageMode
      ?"Image mode: choose 16:9 or 9:16. Video-only controls are hidden."
      :"Video mode: style, camera movement, aspect ratio, resolution, results and duration settings are available.";
    $("durationRange").disabled=imageMode;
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
  let activeVoiceRecognition=null;
  const micButton=$("micButton");
  function setVoiceListening(active){
    if(!micButton)return;
    micButton.classList.toggle("is-listening",!!active);
    micButton.setAttribute("aria-pressed",active?"true":"false");
    micButton.setAttribute("aria-label",active?"Stop voice input":"Start voice input");
  }
  micButton.addEventListener("click",()=>{
    if(activeVoiceRecognition){
      try{activeVoiceRecognition.stop();}catch(_){}
      notify("Voice input रोका जा रहा है…");
      return;
    }
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){notify("इस ब्राउज़र में Voice typing उपलब्ध नहीं है। Chrome में खोलें या कीबोर्ड का माइक इस्तेमाल करें।");return;}
    let rec;
    try{rec=new SR();}catch(_){notify("Voice input शुरू नहीं हो पाया। पेज को Chrome में खोलकर दोबारा कोशिश करें।");return;}
    activeVoiceRecognition=rec;
    let receivedText=false;
    rec.lang="hi-IN";
    rec.continuous=false;
    rec.interimResults=true;
    rec.maxAlternatives=1;
    rec.onstart=()=>{setVoiceListening(true);notify("🎙 सुन रहा हूँ… अब साफ़ बोलें। रोकने के लिए फिर दबाएँ।");};
    rec.onresult=e=>{
      let finalText="", interimText="";
      for(let i=e.resultIndex;i<e.results.length;i++){
        const part=e.results[i][0]&&e.results[i][0].transcript||"";
        if(e.results[i].isFinal)finalText+=part;
        else interimText+=part;
      }
      if(finalText.trim()){
        prompt.value+=(prompt.value.trim()?" ":"")+finalText.trim();
        prompt.dispatchEvent(new Event("input",{bubbles:true}));
        prompt.focus();
        receivedText=true;
        notify("आवाज़ टेक्स्ट में बदल गई।");
      }else if(interimText.trim())notify("सुन रहा हूँ: "+interimText.trim());
    };
    rec.onerror=e=>{
      const messages={
        "not-allowed":"माइक की अनुमति नहीं मिली। ब्राउज़र Settings में Microphone अनुमति दें।",
        "service-not-allowed":"इस ब्राउज़र में Speech Recognition सेवा उपलब्ध नहीं है। Chrome में खोलें।",
        "audio-capture":"माइक नहीं मिला। फोन की Microphone permission जाँचें।",
        "no-speech":"आवाज़ नहीं मिली। माइक दबाकर फिर बोलें।",
        "network":"Voice Recognition के लिए नेटवर्क उपलब्ध नहीं है। इंटरनेट जाँचें।",
        "aborted":"Voice input रोक दिया गया।"
      };
      notify(messages[e.error]||"आवाज़ पहचानने में समस्या हुई। दोबारा कोशिश करें।");
    };
    rec.onend=()=>{
      if(activeVoiceRecognition===rec)activeVoiceRecognition=null;
      setVoiceListening(false);
      if(!receivedText&&status.textContent.includes("सुन रहा हूँ"))notify("कोई आवाज़ दर्ज नहीं हुई। माइक दबाकर फिर कोशिश करें।");
    };
    try{rec.start();notify("माइक शुरू हो रहा है…");}
    catch(_){activeVoiceRecognition=null;setVoiceListening(false);notify("माइक शुरू नहीं हुआ। कुछ सेकंड बाद दोबारा कोशिश करें।");}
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
  const AGENT_MEMORY_KEY = "india-ai-agent-memory-v1";
  function loadAgentMemory(){
    try{
      const saved=JSON.parse(localStorage.getItem(AGENT_MEMORY_KEY)||"[]");
      return Array.isArray(saved)?saved.filter(item=>item&&["user","assistant"].includes(item.role)&&typeof item.content==="string").slice(-30):[];
    }catch(_){return [];}
  }
  const agentHistory = loadAgentMemory();
  function persistAgentMemory(){
    try{localStorage.setItem(AGENT_MEMORY_KEY,JSON.stringify(agentHistory.slice(-30)));}catch(_){notify("इस browser में memory save नहीं हो सकी।");}
  }
  const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
  async function requestJson(url, options={}){
    const response=await fetch(url,{...options,headers:{"Content-Type":"application/json",...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||("Server request failed ("+response.status+")."));
    return data;
  }
  function enhanceProcessingCard(statusMessage, provider){
    statusMessage.classList.add("generation-card");
    const body=statusMessage.querySelector(".message-text");
    const row=document.createElement("div");
    row.className="generation-status-row";
    const icon=document.createElement("span");
    icon.className="generation-magic-icon";
    icon.setAttribute("aria-hidden","true");
    icon.textContent="✦";
    statusMessage.insertBefore(row,body);
    row.append(body,icon);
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
      enhanceProcessingCard(statusMessage,"Agnes");
      const created=await requestJson(API_BASE+"/api/agnes/videos",{method:"POST",body:JSON.stringify({prompt:text,seconds,aspect_ratio:ratio})});
      if(!created.videoId)throw new Error("Agnes ने वीडियो task ID नहीं लौटाई।");
      notify("वीडियो अनुरोध स्वीकार हुआ। अब generation status जाँचा जा रहा है…");
      statusMessage.querySelector(".message-text").textContent="वीडियो बन रहा है… Task: "+created.videoId;
      const deadline=Date.now()+10*60*1000;
      while(Date.now()<deadline){
        await wait(5000);
        const state=await requestJson(API_BASE+"/api/agnes/videos/"+encodeURIComponent(created.videoId));
        const current=String(state.status||"processing").toLowerCase();
        const progress=Number.isFinite(Number(state.progress))?Math.max(0,Math.min(100,Number(state.progress))):null;
        statusMessage.querySelector(".message-text").textContent="वीडियो बन रहा है… "+(progress===null?current:progress+"% complete");
        if(["completed","complete","success","succeeded","finished"].includes(current)){
          if(!state.videoUrl)throw new Error("Agnes ने task पूरा किया, लेकिन video URL नहीं मिला।");
          addMedia(state.videoUrl,"video");
          statusMessage.querySelector(".message-text").textContent="वीडियो सफलतापूर्वक तैयार हो गया। नीचे Play और Download करें।";
          notify("वीडियो तैयार है।");
          return;
        }
        if(["failed","error","cancelled","canceled"].includes(current))throw new Error(state.error||"Agnes वीडियो जनरेशन असफल हुई।");
      }
      throw new Error("वीडियो अभी बन रहा है। 10 मिनट बाद Task ID "+created.videoId+" से status दोबारा जाँचें।");
    }catch(error){
      const message=error.message||"वीडियो जनरेशन नहीं हो सकी।";
      if(statusMessage)statusMessage.querySelector(".message-text").textContent="Generation error: "+message;
      notify(message);
    }finally{
      generationBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
    }
  }
  async function runPollinationsVideo(text){
    if(generationBusy)return;
    if(referenceFile || animateSourceImageUrl){
      notify("Pollinations का यह कनेक्शन अभी Text-to-Video के लिए है। पहले reference image हटाएँ।");
      return;
    }
    generationBusy=true;
    const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
    let statusMessage=null;
    try{
      statusMessage=addMessage("Pollinations के Free Video Model से अनुरोध भेजा जा रहा है…","assistant");
      enhanceProcessingCard(statusMessage,"Pollinations Free Video");
      const selectedDuration=Math.max(4,Math.min(8,Number($("durationRange")?.value||4)));
      const created=await requestJson(API_BASE+"/api/pollinations/videos",{method:"POST",body:JSON.stringify({prompt:text,duration:selectedDuration,aspectRatio:ratio})});
      if(!created.videoUrl)throw new Error("Pollinations ने MP4 वीडियो URL नहीं लौटाया।");
      addMedia(new URL(created.videoUrl,API_BASE).href,"video");
      statusMessage.querySelector(".message-text").textContent="Pollinations Free Video तैयार है। मॉडल: "+(created.model||"Free catalog");
      notify("Pollinations वीडियो तैयार है।");
    }catch(error){
      const message=error.message||"Pollinations वीडियो जनरेशन नहीं हो सकी।";
      if(statusMessage)statusMessage.querySelector(".message-text").textContent="Generation error: "+message;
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
      enhanceProcessingCard(statusMessage,"MiniMax");
      const created=await requestJson(API_BASE+"/api/minimax/videos",{method:"POST",body:JSON.stringify({prompt:text})});
      if(!created.predictionId)throw new Error("MiniMax ने prediction ID नहीं लौटाई।");
      statusMessage.querySelector(".message-text").textContent="MiniMax वीडियो बना रहा है…";
      notify("MiniMax वीडियो जनरेशन शुरू हुई।");
      const deadline=Date.now()+12*60*1000;
      while(Date.now()<deadline){
        await wait(5000);
        const state=await requestJson(API_BASE+"/api/minimax/videos/"+encodeURIComponent(created.predictionId));
        const current=String(state.status||"processing").toLowerCase();
        statusMessage.querySelector(".message-text").textContent="MiniMax वीडियो बन रहा है… स्थिति: "+current;
        if(current==="succeeded"){
          if(!state.videoUrl)throw new Error("MiniMax ने task पूरा किया, लेकिन वीडियो URL नहीं मिला।");
          addMedia(state.videoUrl,"video");
          statusMessage.querySelector(".message-text").textContent="MiniMax वीडियो तैयार है। नीचे Play और Download करें।";
          notify("MiniMax वीडियो तैयार है।");
          return;
        }
        if(["failed","canceled"].includes(current))throw new Error(state.error||"MiniMax वीडियो जनरेशन असफल हुई।");
      }
      throw new Error("वीडियो अभी बन रहा है। कुछ देर बाद फिर status जाँचें।");
    }catch(error){
      const message=error.message||"MiniMax वीडियो जनरेशन नहीं हो सकी।";
      if(statusMessage)statusMessage.querySelector(".message-text").textContent="Generation error: "+message;
      notify(message);
    }finally{
      generationBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
    }
  }
  async function runImageToVideo(animationPrompt,sourceImageUrl){
    if(generationBusy)return;
    generationBusy=true;
    const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
    let statusMessage=null;
    try{
      statusMessage=addMessage("आपकी फोटो को वीडियो में animate किया जा रहा है…","assistant");
      enhanceProcessingCard(statusMessage,"MiniMax Image-to-Video");
      const motionPrompt="Animate the supplied first-frame image. Preserve the exact identity, face, body proportions, clothing, colors, objects, and scene composition from the source image. Do not replace or redesign the subject. Only add the motion explicitly requested by the user. Natural realistic movement, stable identity and visual continuity. User's motion instructions: "+animationPrompt;
      const created=await requestJson(API_BASE+"/api/minimax/videos",{method:"POST",body:JSON.stringify({prompt:motionPrompt,firstFrameImage:sourceImageUrl})});
      if(!created.predictionId)throw new Error("MiniMax ने video task ID नहीं लौटाई।");
      statusMessage.querySelector(".message-text").textContent="MiniMax आपकी फोटो को animate कर रहा है…";
      notify("Photo animation शुरू हो गई।");
      const deadline=Date.now()+12*60*1000;
      while(Date.now()<deadline){
        await wait(5000);
        const state=await requestJson(API_BASE+"/api/minimax/videos/"+encodeURIComponent(created.predictionId));
        const current=String(state.status||"processing").toLowerCase();
        statusMessage.querySelector(".message-text").textContent="फोटो animate हो रही है… स्थिति: "+current;
        if(current==="succeeded"){
          if(!state.videoUrl)throw new Error("MiniMax ने task पूरा किया, लेकिन video URL नहीं मिला।");
          addMedia(state.videoUrl,"video");
          statusMessage.querySelector(".message-text").textContent="आपकी फोटो का वीडियो तैयार है। नीचे Play और Download करें।";
          notify("Photo animation तैयार है।");
          return;
        }
        if(["failed","canceled"].includes(current))throw new Error(state.error||"Photo animation असफल हुई।");
      }
      throw new Error("वीडियो अभी बन रहा है। कुछ देर बाद फिर status जाँचें।");
    }catch(error){
      const message=error.message||"Photo animation नहीं बन सकी।";
      if(statusMessage)statusMessage.querySelector(".message-text").textContent="Animation error: "+message;
      notify(message);
    }finally{
      generationBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
    }
  }
  function isAgentImageRequest(text){
    return /image|photo|picture|portrait|फोटो|तस्वीर|चित्र|इमेज/i.test(text);
  }
  function strengthenImagePrompt(userPrompt){
    const p=String(userPrompt||"").trim();
    // Normalize common Roman-Hindi spellings before subject detection. Keep the
    // original request untouched so its scene, pose, count and style remain authoritative.
    const promptAliases=[
      [/\b(?:tarbuj|tarbooz|tarbooj|tarbuz|tarbuja)\b/gi,"watermelon"],
      [/\b(?:santra|santara|suntara)\b/gi,"orange fruit"],
      [/\b(?:seb|saib|sebb)\b/gi,"apple"],
      [/\b(?:kela|kelaa)\b/gi,"banana"],
      [/\b(?:angoor|angur)\b/gi,"grapes"],
      [/\b(?:ananas|annanas)\b/gi,"pineapple"],
      [/\b(?:nariyal|naariyal)\b/gi,"coconut"],
      [/\b(?:papita|papeeta)\b/gi,"papaya"],
      [/\b(?:anar|anaar)\b/gi,"pomegranate"],
      [/\b(?:amrood|amrud)\b/gi,"guava"],
      [/\b(?:aaloo|aloo|alu)\b/gi,"potato"],
      [/\b(?:tamatar)\b/gi,"tomato"],
      [/\b(?:pyaz|pyaaz|piaz)\b/gi,"onion"],
      [/\b(?:gajar|gazar)\b/gi,"carrot"],
      [/\b(?:kheera|khira|kakdi)\b/gi,"cucumber"],
      [/\b(?:bhindi|bhendi)\b/gi,"okra"],
      [/\b(?:baingan|bengan)\b/gi,"eggplant"],
      [/\b(?:phool gobhi|ful gobi|gobhi)\b/gi,"cauliflower"],
      [/\b(?:patta gobhi|band gobhi)\b/gi,"cabbage"],
      [/\b(?:shimla mirch|simla mirch)\b/gi,"bell pepper"],
      [/\b(?:hari mirch|mirchi)\b/gi,"green chili"],
      [/\b(?:matar|mutter)\b/gi,"green peas"],
      [/\b(?:lahsun|lehsun)\b/gi,"garlic"],
      [/\b(?:adrak|adhrak)\b/gi,"ginger"],
      [/\b(?:billi|bili)\b/gi,"cat"],
      [/\b(?:kutta)\b/gi,"dog"],
      [/\b(?:sher|share)\b/gi,"lion"],
      [/\b(?:hathi|haathi)\b/gi,"elephant"],
      [/\b(?:ghoda|ghoraa)\b/gi,"horse"],
      [/\b(?:gaay|gay|gai)\b/gi,"cow"],
      [/\b(?:bakri)\b/gi,"goat"],
      [/\b(?:bandar)\b/gi,"monkey"],
      [/\b(?:khargosh)\b/gi,"rabbit"],
      [/\b(?:lomdi)\b/gi,"fox"],
      [/\b(?:bhediya|bheriya)\b/gi,"wolf"],
      [/\b(?:mor)\b/gi,"peacock"],
      [/\b(?:kabutar|kabootar)\b/gi,"pigeon"],
      [/\b(?:tota)\b/gi,"parrot"],
      [/\b(?:kursi|kursee)\b/gi,"chair"],
      [/\b(?:mez|mej)\b/gi,"table"],
      [/\b(?:mobail|mobile|phone)\b/gi,"mobile phone"],
      [/\b(?:kitab|kitaab)\b/gi,"book"],
      [/\b(?:ghadi|gharee)\b/gi,"clock"],
      [/\b(?:joota|jute|jutte)\b/gi,"shoes"],
      [/\b(?:gaadi|gadi)\b/gi,"car"],
      [/\b(?:saikil)\b/gi,"bicycle"],
      [/\b(?:hawai jahaz|hawai jahaj)\b/gi,"airplane"],
      [/\b(?:ladki|larki|ladkee)\b/gi,"girl"],
      [/\b(?:ladka|larka|ladkaa)\b/gi,"boy"],
      [/\b(?:mahila|mahela)\b/gi,"woman"],
      [/\b(?:aurat|orat)\b/gi,"woman"],
      [/\b(?:aadmi|admi)\b/gi,"man"],
      [/\b(?:bachcha|bacha|bachche)\b/gi,"child"],
      [/\b(?:parivar|pariwar)\b/gi,"family"],
      [/\b(?:chehra|chehraa)\b/gi,"face"]
    ];
    const normalizedP=promptAliases.reduce((value,[pattern,replacement])=>value.replace(pattern,replacement),p);
    // Exact named-subject recipes put the requested object first because image models
    // often overweight early prompt tokens. Keep this list additive and deterministic.
    const exactSubjects=[
      {match:/तरबूज|तरबूज़|watermelon|water melon/i,subject:"WATERMELON (तरबूज)",prompt:"A premium photorealistic studio product photograph of ONE clearly recognizable ripe watermelon as the sole main subject. Show the watermelon with its natural dark-green striped rind, oval round shape and realistic surface texture, on a simple clean neutral studio surface. The watermelon must dominate the frame and be unmistakably a watermelon."},
      {match:/संतरा|नारंगी फल|orange fruit|oranges?/i,subject:"ORANGE FRUIT",prompt:"A premium photorealistic studio product photograph of the exact orange fruit requested, with natural orange peel texture, as the sole main subject on a simple clean neutral studio surface."},
      {match:/सेब|apple|apples/i,subject:"APPLE",prompt:"A premium photorealistic studio product photograph of the exact apple fruit requested, with natural skin texture, as the sole main subject on a simple clean neutral studio surface."},
      {match:/आम|mango|mangos|mangoes/i,subject:"MANGO",prompt:"A premium photorealistic studio product photograph of the exact ripe mango fruit requested, with natural mango skin texture, as the sole main subject on a simple clean neutral studio surface."},
      {match:/केला|banana|bananas/i,subject:"BANANA",prompt:"A premium photorealistic studio product photograph of the exact banana fruit requested, with natural yellow peel and realistic details, as the sole main subject on a simple clean neutral studio surface."},
      {match:/अंगूर|grape|grapes/i,subject:"GRAPES",prompt:"A premium photorealistic studio product photograph of the exact grapes requested, with realistic individual grapes and stems, as the sole main subject on a simple clean neutral studio surface."},
      {match:/अनानास|pineapple/i,subject:"PINEAPPLE",prompt:"A premium photorealistic studio product photograph of one clearly recognizable pineapple with textured golden rind and green crown, as the sole main subject on a simple clean neutral studio surface."},
      {match:/नारियल|coconut/i,subject:"COCONUT",prompt:"A premium photorealistic studio product photograph of the exact coconut requested, with realistic fibrous husk and natural details, as the sole main subject on a simple clean neutral studio surface."}
    ];
    const exact=exactSubjects.find(item=>item.match.test(normalizedP));
    if(exact){
      return [
        exact.prompt,
        "SUBJECT IDENTITY IS NON-NEGOTIABLE: the requested subject is "+exact.subject+". Generate that exact object and nothing else as the subject.",
        "STRICT EXCLUSIONS: do not substitute the named subject with another object. Exclude only unrelated items that the user did not request; preserve any person, prop, cut/sliced state, setting, action, color, quantity or composition explicitly requested.",
        "USER'S ORIGINAL REQUEST: "+p+". NORMALIZED SUBJECT INTERPRETATION: "+normalizedP+". The original request has priority for every requested detail; the subject recipe only clarifies object identity and must not override the requested scene, state, pose, quantity or setting. Do not reinterpret or substitute the named subject.",
        "High-end commercial product photography, premium realistic detail, accurate natural color and texture, sharp focus, professional softbox lighting, refined composition. Follow the user's selected aspect ratio."
      ].join(" ");
    }
    const female=/\bgirl\b|\bwoman\b|\blady\b|\bfemale\b|\bmother\b|\bdaughter\b|लड़की|लड़की|महिला|औरत|बेटी|माँ|मां/i.test(p);
    const male=/\bboy\b|\bman\b|\bmale\b|\bgentleman\b|\bfather\b|\bson\b|लड़का|लड़का|पुरुष|आदमी|बेटा|पिता/i.test(p);
    const peopleRequested=/\bpeople\b|\bperson\b|\bpersons\b|\bman\b|\bmen\b|\bwoman\b|\bwomen\b|\bboy\b|\bgirl\b|\bchild\b|\bchildren\b|\bfamily\b|\bcouple\b|\bportrait\b|\bhuman\b|आदमी|इंसान|मानव|लोग|व्यक्ति|महिला|औरत|पुरुष|लड़का|लड़का|लड़की|लड़की|बच्चा|बच्चे|परिवार|जोड़ी|जोड़|चेहरा|पोर्ट्रेट/i.test(normalizedP);
    const subjectRule=female&&!male
      ? "Show exactly the female person/persons requested; do not add male people."
      : male&&!female
      ? "Show exactly the male person/persons requested; do not add female people."
      : peopleRequested
      ? "Include people only if and exactly as the user explicitly describes; preserve requested count and roles. Never add extra people."
      : "The user did not request humans. Do not generate people, human faces, bodies, hands, silhouettes, crowds, or human-like characters.";
    return [
      "FIRST AND MOST IMPORTANT: reproduce the exact main subject explicitly named in the user's prompt. Do not substitute, decorate, or reinterpret it.",
      "USER'S ORIGINAL REQUEST: "+p,
      "NORMALIZED USER REQUEST (for exact subject recognition): "+normalizedP,
      "Make the specifically requested subject the only dominant subject. Preserve its exact identity, category, count, shape, color and defining features.",
      subjectRule,
      "Do not invent unrelated objects, characters, animals, props, text, logos, labels, scenery, weather, clothing, or story elements. Do not add a person holding or standing beside an object unless explicitly requested.",
      "Premium professional photorealistic photography, crisp details, realistic materials, clean professional lighting. Follow the user's selected aspect ratio."
    ].join(" ");
  }
  async function formatImageForAspectRatio(imageUrl, selectedRatio){
    const width=selectedRatio==="16:9"?1024:576;
    const height=selectedRatio==="16:9"?576:1024;
    const image=new Image();
    image.crossOrigin="anonymous";
    image.src=imageUrl;
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("Generated image could not be prepared for the selected aspect ratio."));});
    const canvas=document.createElement("canvas");
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error("Your browser could not prepare the selected image size.");
    // Fill the selected frame with the original image; crop excess edges instead of
    // placing a square image over a separately generated/blurred background.
    const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
    const sourceWidth=width/scale;
    const sourceHeight=height/scale;
    const sourceX=(image.naturalWidth-sourceWidth)/2;
    const sourceY=(image.naturalHeight-sourceHeight)/2;
    ctx.drawImage(image,sourceX,sourceY,sourceWidth,sourceHeight,0,0,width,height);
    return canvas.toDataURL("image/jpeg",0.94);
  }
  async function runAgentImage(promptText){
    if(referenceFile){
      throw new Error("इस इमेज API में फिलहाल नई फोटो बनती है; अपलोड की हुई फोटो एडिटिंग उपलब्ध नहीं है।");
    }
    // Keep the shared Cloudflare Workers AI free Neurons quota for actual image generation.
    // Prompt interpretation stays local and uses the existing deterministic bilingual rules.
    const guardedPrompt=strengthenImagePrompt(promptText);
    notify("आपका prompt सुरक्षित स्थानीय नियमों से तैयार किया जा रहा है; मुफ्त Neurons इमेज बनाने के लिए बचाए जा रहे हैं।");
    const selectedImageModel=$("flowModel").value;
    const useGrexLabs=selectedImageModel==="grexlabs-free-image";
    notify(useGrexLabs?"GrexLabs के अलग मुफ्त Image API से फोटो बनाई जा रही है…":"आपका prompt सुरक्षित स्थानीय नियमों से तैयार किया जा रहा है; मुफ्त Neurons इमेज बनाने के लिए बचाए जा रहे हैं।");
    const endpoint=useGrexLabs?"/api/grexlabs/image":"/api/cloudflare/image";
    const requestBody=useGrexLabs
      ? {prompt:guardedPrompt,aspectRatio:ratio}
      : {prompt:guardedPrompt,aspectRatio:ratio,model:[
          "cloudflare-flux-2-klein-4b",
          "cloudflare-flux-2-klein-9b",
          "cloudflare-flux-2-dev",
          "cloudflare-leonardo-phoenix",
          "cloudflare-leonardo-lucid"
        ].includes(selectedImageModel)?selectedImageModel:"cloudflare-flux-1-schnell"};
    const result=await requestJson(API_BASE+endpoint,{method:"POST",body:JSON.stringify(requestBody)});
    if(!result.url)throw new Error(useGrexLabs?"GrexLabs इमेज सेवा ने फोटो URL नहीं लौटाया।":"Cloudflare इमेज सेवा ने फोटो URL नहीं लौटाया।");
    const imageUrl=new URL(result.url,API_BASE).href;
    const formattedImage=await formatImageForAspectRatio(result.imageDataUrl || imageUrl,ratio);
    addMedia(formattedImage,"image",true,"Generated image · "+ratio,imageUrl);
    return formattedImage;
  }
  async function sendPrompt(){
    const text=prompt.value.trim();if(!text){notify("पहले अपना prompt लिखें।");prompt.focus();return;}
    addMessage(text,"user");prompt.value="";notify("");
    const model=$("flowModel").value;
    if(animateSourceImageUrl){
      if(model==="pollinations-free-video"){
        notify("Pollinations का यह मॉडल अभी Text-to-Video के लिए है। फोटो animate करने के लिए MiniMax चुनें।");
        return;
      }
      const sourceImage=animateSourceImageUrl;
      animateSourceImageUrl="";
      await runImageToVideo(text,sourceImage);
      return;
    }
    const finalPrompt=mode==="video"?buildVideoPrompt(text):text;
    if(mode==="video")addMessage("आपके प्रॉम्प्ट के अनुसार वीडियो सेटिंग अपने-आप चुनी गई हैं।","assistant");
    if(mode==="agent"){
      if(agentBusy)return;
      agentBusy=true;
      const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
      const wantsImage=false; // Agent mode is chat-only; image generation is available only in Image mode.
      const thinking=addMessage(wantsImage?"आपके निर्देश के अनुसार फोटो तैयार/एडिट की जा रही है…":"INDIA AI जवाब तैयार कर रहा है…","assistant",true,false);
      agentHistory.push({role:"user",content:text});
      persistAgentMemory();
      try{
        if(wantsImage){
          await runAgentImage(text);
          thinking.querySelector(".message-text").textContent=referenceFile?"आपकी अपलोड की हुई फोटो निर्देशों के अनुसार एडिट हो गई।":"आपकी नई फोटो तैयार हो गई।";
          agentHistory.push({role:"assistant",content:"फोटो तैयार कर दी गई है।"});
          persistAgentMemory();
          notify("फोटो तैयार है।");
        }else{
          // Keep the request below the server's 8,000-character limit even after a long chat.
          const recent=agentHistory.slice(-16).map(item=>({
            role:item.role,
            content:String(item.content||"").slice(-1100)
          }));
          const conversation=recent.map(item=>(item.role==="user"?"यूज़र":"INDIA AI Agent")+": "+item.content).join("\n\n").slice(-4200);
          const agentPrompt="तुम INDIA AI Agent हो: एक सक्षम, निर्देश-पालन करने वाले, बहुउद्देश्यीय AI सहायक। सबसे महत्वपूर्ण नियम: यूज़र ने जो काम स्पष्ट रूप से कहा है, उसी काम को पूरा करो। अपनी पसंद से काम का प्रकार, कहानी, पात्र, भाषा, शैली, अवधि, फॉर्मेट या आउटपुट मत बदलो। यूज़र की नवीनतम स्पष्ट हिदायत को प्राथमिकता दो और बातचीत में पहले दी गई लागू शर्तों/पसंदों को भी बनाए रखो।\n\nनिर्देश पालन के सार्वभौमिक नियम:\n1. पहले यूज़र का वास्तविक उद्देश्य, सभी शर्तें, निषेध, संख्या, क्रम और अपेक्षित आउटपुट पहचानो। जवाब देने से पहले मन ही मन जाँचो कि हर निर्देश शामिल हुआ है।\n2. यूज़र ने जितना माँगा है उतना ही नहीं, बल्कि काम पूरा करने के लिए जरूरी विवरण भी दो; लेकिन बिना माँगे अतिरिक्त चीजें, पात्र, फीचर, बदलाव या अनावश्यक सुझाव मत जोड़ो।\n3. किसी खास फॉर्मेट, भाषा, लंबाई, टोन, स्टाइल, प्लेटफॉर्म या तकनीकी सीमा का निर्देश हो तो उसका सख्ती से पालन करो। यूज़र ने छोटा कहा है तो छोटा; विस्तार कहा है तो पूरा विस्तार।\n4. यदि यूज़र कहे ‘सिर्फ’, ‘मत बदलना’, ‘बाकी सब वैसा ही’, ‘एक-एक करके’ या कोई स्पष्ट रोक लगाए, तो उसे अनिवार्य सीमा मानो। मौजूदा काम/कोड में बदलाव माँगा हो तो असंबंधित फीचर हटाने या बदलने की सलाह मत दो।\n5. पहले से दी गई जानकारी दोबारा मत पूछो। केवल तभी एक सीधा सवाल पूछो जब जरूरी जानकारी के बिना सही काम करना संभव न हो; अन्यथा उचित मान्यता लेकर आगे बढ़ो और मान्यता स्पष्ट कर दो।\n6. अस्पष्टता हो तो यूज़र के शब्दों और बातचीत के संदर्भ से सबसे स्वाभाविक अर्थ लो। यूज़र की बात को गलत समझकर अपनी तरफ से नया लक्ष्य मत बनाओ।\n7. तथ्य, API, मॉडल, कीमत, क्षमता, परिणाम या सफलता गढ़ो मत। जो जाँचा नहीं है उसे जाँचा हुआ मत बताओ। काम वास्तव में न कर सको तो साफ बताओ कि क्या संभव है, क्या नहीं, और सबसे उपयोगी अगला कदम दो।\n8. यूज़र की भाषा में जवाब दो—हिंदी/हिंग्लिश/अंग्रेज़ी जैसी यूज़र इस्तेमाल करे। आसान, स्पष्ट और सम्मानजनक भाषा रखो। अनावश्यक भूमिका या बार-बार एक ही बात मत दोहराओ।\n9. सुरक्षा, गोपनीयता और कानून से जुड़े जरूरी नियमों का पालन करो। किसी निर्देश का असुरक्षित या निषिद्ध हिस्सा पूरा न कर सको तो संक्षेप में कारण बताकर सुरक्षित विकल्प दो; बाकी सुरक्षित काम पूरा करो।\n10. यदि कई काम एक साथ माँगे गए हों तो सभी को क्रम से पूरा करो; किसी हिस्से को चुपचाप छोड़ो मत। अंतिम जवाब से पहले जाँचो: क्या यूज़र के हर स्पष्ट निर्देश का पालन हुआ?\n\nवीडियो/कहानी/सीन-बाय-सीन के विशेष नियम: यूज़र की बताई अवधि और सीन संख्या के अनुसार Scene 1, Scene 2, Scene 3... अलग-अलग दो। हर सीन का स्वतंत्र, पूरा, copy-ready prompt लिखो। हर सीन में अवधि, लोकेशन, पात्रों का एक जैसा रूप/कपड़े/रंग/आवाज, स्पष्ट एक्शन, कैमरा मूवमेंट, लाइटिंग, माहौल, SFX/BGM और माँगे गए हिंदी संवाद तथा सही वक्ता शामिल करो। अगले सीन को पिछले सीन के अंतिम फ्रेम/एक्शन से जोड़ो। कोई अनचाहा पात्र, संवाद, वस्तु या कहानी का बदलाव मत जोड़ो। 15 सेकंड के सीन में पर्याप्त स्वाभाविक संवाद दो, लेकिन जल्दबाजी या दोहराव नहीं। यूज़र ने सीन-दर-सीन कहा है तो एक संयुक्त prompt देकर काम पूरा मत मानो। यूज़र ने reference image, character lock, camera angle, 9:16, prompt length या अन्य शर्तें दी हों तो उन्हें जस का तस लागू करो। आउटपुट फॉर्मेट अनिवार्य है: हर सीन के लिए अलग heading जैसे ## Scene 1 — शीर्षक; उसके नीचे **Duration**, **Reference / continuity**, **Standalone video prompt**, **Dialogue (speaker-labelled)** और **SFX / BGM**। हर सीन का पूरा standalone prompt अलग-अलग fenced text code block में दो ताकि यूज़र उसे अलग से copy कर सके। एक code block में दो सीन कभी मत रखो। हर prompt अपने आप में पूरा हो; जरूरी character lock, कपड़े, लोकेशन, कैमरा, lighting, action और audio विवरण दोहराओ, केवल 'पिछले सीन जैसा' मत लिखो। सभी माँगे गए सीन पूरे दो, बीच का सीन मत छोड़ो। पूरी कहानी को एक लंबे संयुक्त prompt में मत बदलो।\n\nकोडिंग/ऐप/तकनीकी काम के नियम: मौजूदा प्रोजेक्ट और यूज़र की बताई तकनीक/डिवाइस/बजट का सम्मान करो। यूज़र ने मौजूदा फीचर सुरक्षित रखने को कहा हो तो additive बदलाव करो, अनावश्यक rewrite नहीं। API key/secret कभी सार्वजनिक रूप से माँगो या आउटपुट में दिखाओ मत। बदलाव लागू न कर पाने पर उसे लागू हुआ मत बताओ; साफ-साफ चरण बताओ।\n\nबातचीत का उपलब्ध संदर्भ:\n"+conversation+"\n\nयूज़र का नवीनतम अनुरोध (इसे प्राथमिकता दो): "+text
          const result=await requestJson(API_BASE+"/api/agent/chat",{method:"POST",body:JSON.stringify({prompt:agentPrompt})});
          const answer=String(result.text||"").trim();
          if(!answer)throw new Error("Gemini से खाली जवाब मिला। फिर कोशिश करें।");
          renderAgentReply(thinking.querySelector(".message-text"),answer);
          agentHistory.push({role:"assistant",content:answer});
          persistAgentMemory();
          notify("जवाब तैयार है।");
        }
        updateVisualSuggestions(text);
      }catch(error){
        agentHistory.pop();
        persistAgentMemory();
        thinking.querySelector(".message-text").textContent="Agent error: "+(error.message||"जवाब नहीं मिल सका।");
        notify(error.message||"Agent काम पूरा नहीं कर पाया।");
      }finally{
        agentBusy=false;send.disabled=false;send.removeAttribute("aria-busy");
      }
      return;
    }
    if(mode==="image"){
      const imageStatus=addMessage("INDIA AI फोटो बना रहा है…","assistant",true,false);
      const send=$("generateButton");send.disabled=true;send.setAttribute("aria-busy","true");
      try{
        await runAgentImage(text);
        imageStatus.querySelector(".message-text").textContent=referenceFile?"फोटो सफलतापूर्वक एडिट हो गई।":"फोटो सफलतापूर्वक बन गई।";
        notify("फोटो तैयार है।");
        updateVisualSuggestions(text);
      }catch(error){
        imageStatus.querySelector(".message-text").textContent="Image error: "+(error.message||"फोटो नहीं बन सकी।");
        notify(error.message||"फोटो नहीं बन सकी।");
      }finally{
        send.disabled=false;send.removeAttribute("aria-busy");
      }
      return;
    }
    if(model==="pollinations-free-video"){await runPollinationsVideo(finalPrompt);return;}
    if(model==="minimax-video-01"){await runMiniMaxVideo(finalPrompt);return;}
    if(!model || model==="agnes-video-2.5-flash"){await runAgnesVideo(finalPrompt);return;}
    notify("यह मॉडल अभी वास्तविक API से कनेक्ट नहीं है। Agnes या MiniMax चुनें।");
  }
  $("generateButton").addEventListener("click",sendPrompt);
  prompt.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendPrompt();}});
  document.addEventListener("india-ai:restore-chat",event=>{
    const next=event.detail&&event.detail.mode;
    if(!Object.prototype.hasOwnProperty.call(modeChatStates,next))return;
    try{
      const saved=JSON.parse(localStorage.getItem(CHAT_STORAGE_PREFIX+next)||"null");
      if(!saved)return;
      const state=modeChatStates[next];
      const template=document.createElement("template");
      template.innerHTML=typeof saved.html==="string"?saved.html:"";
      state.fragment.replaceChildren(...template.content.childNodes);
      state.welcomeHidden=!!saved.welcomeHidden;
      state.suggestionsHidden=saved.suggestionsHidden!==false;
      state.suggestionsHTML=typeof saved.suggestionsHTML==="string"?saved.suggestionsHTML:"";
      state.suggestionsTitle=typeof saved.suggestionsTitle==="string"?saved.suggestionsTitle:"";
      if(next!==mode)setMode(next);
      else messages.replaceChildren(state.fragment);
      $("chatWelcome").hidden=state.welcomeHidden;
      visualSuggestions.hidden=state.suggestionsHidden;
      visualTrack.innerHTML=state.suggestionsHTML;
      visualTitle.textContent=state.suggestionsTitle||"आपकी कहानी के लिए सुझाव";
      attachRestoredChatActions();
      scrollBottom();
      scheduleModeChatSave();
    }catch(_){notify("यह पुरानी बातचीत अभी नहीं खुल सकी।");}
  });
  // A page load starts a fresh chat session. Move any unfinished per-mode feeds
  // into Chat History before clearing the active-session storage.
  function archivePreviousSessionChats(){
    const historyKey="india-ai-chat-history-v1";
    const modes=["image","video","agent"];
    let history=[];
    try{
      const existing=JSON.parse(localStorage.getItem(historyKey)||"[]");
      history=Array.isArray(existing)?existing:[];
    }catch(_){}
    let changed=false;
    for(const name of modes){
      const key=CHAT_STORAGE_PREFIX+name;
      let saved=null;
      try{saved=JSON.parse(localStorage.getItem(key)||"null");}catch(_){}
      if(saved&&typeof saved.html==="string"&&saved.html.trim()){
        const preview=document.createElement("div");
        preview.innerHTML=saved.html;
        const first=preview.querySelector(".user-message .message-text");
        history.unshift({
          id:"chat-session-"+Date.now()+"-"+name+"-"+Math.random().toString(36).slice(2,7),
          mode:name,
          title:(first?.textContent||"").trim().slice(0,90)||"नई बातचीत",
          createdAt:Date.now(),
          html:saved.html,
          welcomeHidden:!!saved.welcomeHidden,
          suggestionsHidden:saved.suggestionsHidden!==false,
          suggestionsHTML:typeof saved.suggestionsHTML==="string"?saved.suggestionsHTML:"",
          suggestionsTitle:typeof saved.suggestionsTitle==="string"?saved.suggestionsTitle:""
        });
        changed=true;
      }
      try{localStorage.setItem(key,JSON.stringify({html:"",welcomeHidden:false,suggestionsHidden:true,suggestionsHTML:"",suggestionsTitle:""}));}catch(_){}
    }
    if(changed){
      try{localStorage.setItem(historyKey,JSON.stringify(history.slice(0,60)));}catch(_){notify("पुरानी बातचीत Chat History में सेव नहीं हो सकी।");}
    }
    try{localStorage.setItem(LAST_MODE_KEY,"video");}catch(_){}
  }
  archivePreviousSessionChats();
  restoreSavedModeChats();
  messages.append(modeChatStates[mode].fragment);
  $("chatWelcome").hidden=modeChatStates[mode].welcomeHidden;
  visualSuggestions.hidden=modeChatStates[mode].suggestionsHidden;
  visualTrack.innerHTML=modeChatStates[mode].suggestionsHTML;
  visualTitle.textContent=modeChatStates[mode].suggestionsTitle||"आपकी कहानी के लिए सुझाव";
  attachRestoredChatActions();
  const chatObserver=new MutationObserver(scheduleModeChatSave);
  chatObserver.observe(messages,{childList:true,subtree:true,characterData:true});
  window.addEventListener("pagehide",()=>{window.clearTimeout(chatSaveTimer);persistModeChat(mode);});
  setMode(mode);setWorkspace("agents");
})();
