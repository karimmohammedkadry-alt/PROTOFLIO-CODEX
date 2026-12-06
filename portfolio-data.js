import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, onSnapshot, query, where, doc, getDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig);
const db=getFirestore(app);
const list=document.querySelector(".project-list");

async function applyPortfolioSettings(){
  try{
    const snapshot=await getDoc(doc(db,"settings","portfolio"));
    if(!snapshot.exists())return;
    const settings=snapshot.data();
    if(settings.title){document.title=settings.title;const og=document.querySelector('meta[property="og:title"]');if(og)og.content=settings.title;}
    if(settings.description){const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=settings.description;const og=document.querySelector('meta[property="og:description"]');if(og)og.content=settings.description;}
    if(settings.instagram){const link=document.querySelector("#instagram-link");if(link)link.href=settings.instagram;}
    if(settings.tiktok){const link=document.querySelector("#tiktok-link");if(link)link.href=settings.tiktok;}
  }catch(error){console.warn("CODEX portfolio settings unavailable:",error);}
}
applyPortfolioSettings();

const analyticsEvents=collection(db,"analyticsEvents");
function getVisitorId(){
  let id=localStorage.getItem("codex-visitor-id");
  if(!id){id=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2))+Math.random().toString(36).slice(2,8);localStorage.setItem("codex-visitor-id",id);}
  return id;
}
function trackPortfolioView(){
  try{
    if(sessionStorage.getItem("codex-view-counted")==="1")return;
    const visitorId=getVisitorId();
    addDoc(analyticsEvents,{type:"portfolio_view",visitorId,createdAt:serverTimestamp()}).then(()=>{
      sessionStorage.setItem("codex-view-counted","1");
    }).catch(error=>console.warn("Portfolio analytics write failed:",error));
    fetch("https://protoflio-codex.vercel.app/api/telegram-visit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page:"portfolio",title:document.title,visitorId})}).catch(()=>{});
  }catch(error){console.warn("Portfolio analytics unavailable:",error);}
}
trackPortfolioView();


if(list){
  const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const httpsUrl=value=>{try{const u=new URL(value);return u.protocol==="https:"?u.href:"#";}catch{return "#";}};
  const portfolioArtwork={
    water:"https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1600&q=88",
    "arkan-real-estate":"https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=88",
    roua:"https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=88",
    doco:"https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=88",
    athar:"https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=88"
  };
  const previewUrl=p=>p.image&&httpsUrl(p.image)!=="#"?httpsUrl(p.image):
    (["flora-fashion","hik-dev"].includes(p.id)?("https://s.wordpress.com/mshots/v1/"+encodeURIComponent(httpsUrl(p.url))+"?w=1600"):(portfolioArtwork[p.id]||("https://s.wordpress.com/mshots/v1/"+encodeURIComponent(httpsUrl(p.url))+"?w=1600")));
  const searchInput=document.querySelector("#portfolio-search");
  const searchCount=document.querySelector("#portfolio-search-count");
  let allProjects=[];
  function renderProjects(){
    const term=(searchInput?.value||"").trim().toLocaleLowerCase();
    const projects=allProjects.filter(p=>[p.name,p.category].some(value=>String(value||"").toLocaleLowerCase().includes(term)));
    if(searchCount)searchCount.textContent=projects.length+" / "+allProjects.length+" PROJECTS";
    if(!projects.length){
      list.innerHTML='<p class="portfolio-no-results">NO MATCHES — TRY ANOTHER SEARCH.</p>';
      return;
    }
    list.innerHTML=projects.map((p,i)=>{
      const url=httpsUrl(p.url);
      const large=i===0||i===projects.length-1?" project-large":"";
      return `<a class="project reveal${large}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">
        <div class="project-visual screenshot-visual"><img class="project-screenshot" src="${escapeHtml(previewUrl(p))}" alt="Website preview of ${escapeHtml(p.name)}" loading="lazy" decoding="async"><span class="project-tag">${escapeHtml(p.category||"PROJECT")}</span></div>
        <div class="project-info"><h3>${escapeHtml(p.name)}</h3><span>${String(i+1).padStart(2,"0")} / ${String(projects.length).padStart(2,"0")}</span><span class="project-arrow">↗</span></div>
      </a>`;
    }).join("");
    list.querySelectorAll("a.project").forEach(anchor=>anchor.addEventListener("click",()=>{
      try{const p=allProjects.find(item=>httpsUrl(item.url)===anchor.href);if(p)addDoc(analyticsEvents,{type:"project_visit",projectId:String(p.id),projectName:String(p.name||"").slice(0,70),visitorId:getVisitorId(),createdAt:serverTimestamp()}).catch(()=>{});}catch(error){}
    },{passive:true}));
    if("IntersectionObserver" in window){
      const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("visible","is-visible");observer.unobserve(entry.target);}}),{threshold:.12});
      list.querySelectorAll(".reveal").forEach(el=>observer.observe(el));
    } else list.querySelectorAll(".reveal").forEach(el=>el.classList.add("visible","is-visible"));
  }
  searchInput?.addEventListener("input",renderProjects);
  const projectsQuery=query(collection(db,"projects"),where("published","==",true));
  onSnapshot(projectsQuery,snapshot=>{
    allProjects=snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||999)-(b.order||999));
    renderProjects();
    document.querySelectorAll(".hero-index").forEach(el=>el.textContent=`[ 001 — ${String(allProjects.length).padStart(3,"0")} ]`);
    const workLink=document.querySelector('nav a[href="#work"] sup');
    if(workLink)workLink.textContent=String(allProjects.length).padStart(2,"0");
  },error=>console.error("CODEX project feed unavailable:",error));
}
