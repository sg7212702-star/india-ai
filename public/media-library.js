import {createLocalMediaStore} from "./local-media-store.js";
const store=createLocalMediaStore();
let urls=[];
function cleanup(){urls.forEach(url=>URL.revokeObjectURL(url));urls=[];}
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
async function render(kind,container){
 cleanup();
 container.replaceChildren();
 const isMedia=kind==="media";
 const heading=el("strong","local-library-heading",isMedia?"My Images & Videos":"My Creations");
 const note=el("p","local-library-note",isMedia
  ?"आपकी सभी सेव की गई मीडिया फाइलें। फोटो और वीडियो को अलग-अलग फ़िल्टर करके देखें।"
  :"INDIA AI में बनाई गई आपकी Creations — सबसे नई फाइल पहले दिखाई जाएगी।");
 container.append(heading,note);
 let filter="all";
 const filters=el("div","local-library-filters");
 const grid=el("div","local-library-grid");
 if(isMedia)container.append(filters);
 container.append(grid);
 try{
  const items=await store.list();
  if(!items.length){grid.append(el("p","local-library-empty","अभी कोई सेव की गई फोटो या वीडियो नहीं है। अगली सफल generation अपने-आप यहाँ सेव होगी।"));return;}
  const counts={all:items.length,image:items.filter(x=>x.type==="image").length,video:items.filter(x=>x.type==="video").length};
  const cards=[];
  for(const item of items){
   const card=el("article","local-library-card"+(isMedia?" media-library-card":" creation-library-card"));
   const preview=el("div","local-library-preview");
   const full=await store.get(item.id);
   if(!full?.blob){card.append(el("p","local-library-empty","यह फाइल उपलब्ध नहीं है।"));cards.push({type:item.type,card});continue;}
   const url=URL.createObjectURL(full.blob);urls.push(url);
   if(item.type==="video"){const video=el("video");video.src=url;video.controls=true;video.playsInline=true;video.preload="metadata";preview.append(video);}
   else{const img=el("img");img.src=url;img.alt=item.label||"Generated image";preview.append(img);}
   const title=el("b","local-library-title",item.label||(item.type==="video"?"Generated video":"Generated image"));
   const meta=el("small","local-library-meta",new Date(item.createdAt).toLocaleString()+" · "+(item.size/1048576).toFixed(1)+" MB");
   const tag=el("span","local-library-type",item.type==="video"?"VIDEO":"PHOTO");
   const actions=el("div","local-library-actions"),download=el("a","local-library-download","↓ Download"),remove=el("button","local-library-delete","Delete");
   download.href=url;download.download=(item.type==="video"?"india-ai-video":"india-ai-image")+"-"+item.id+(item.type==="video"?".mp4":".jpg");
   remove.type="button";
   remove.addEventListener("click",async()=>{
    if(!confirm("इस फाइल को इसी डिवाइस की INDIA AI Library से हटाएँ?"))return;
    remove.disabled=true;
    try{await store.remove(item.id);await render(kind,container);}
    catch(error){remove.disabled=false;note.textContent=error.message||"Delete failed.";}
   });
   actions.append(download,remove);card.append(preview,tag,title,meta,actions);cards.push({type:item.type,card});
  }
  if(isMedia){
   const choices=[["all","All",counts.all],["image","Photos",counts.image],["video","Videos",counts.video]];
   const buttons=[];
   for(const [value,label,count] of choices){
    const button=el("button","local-library-filter"+(value==="all"?" is-active":""),label+" · "+count);
    button.type="button";button.setAttribute("aria-pressed",String(value==="all"));
    button.addEventListener("click",()=>{
     filter=value;
     buttons.forEach(([v,b])=>{const active=v===filter;b.classList.toggle("is-active",active);b.setAttribute("aria-pressed",String(active));});
     cards.forEach(entry=>{entry.card.hidden=filter!=="all"&&entry.type!==filter;});
    });
    buttons.push([value,button]);filters.append(button);
   }
  }
  cards.forEach(entry=>grid.append(entry.card));
 }catch(error){note.textContent=error.message||"Local media library could not be opened.";}
}
document.addEventListener("india-ai:open-library",event=>{
 const {kind,container}=event.detail||{};
 if(container&&["media","creations"].includes(kind))render(kind,container);
});
