import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, writeBatch, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const projectsRef = collection(db, "projects");
const $ = (s) => document.querySelector(s);
const loginView = $("#login-view");
const dashboardView = $("#dashboard-view");
const loginForm = $("#login-form");
const projectForm = $("#project-form");
const list = $("#project-list");
let projects = [];
let activeFilter = "all";
let searchTerm = "";
let currentUser = null;
let currentRole = "guest";
const OWNER_UID = "Fi1BB95x6ic1KjEtb7FPpihng6g2";
const pageIds = ["overview","appearance","shortcuts","portfolio-settings","notifications","accounts","security","analytics"];

const starterProjects = [
  {id:"flora-fashion",name:"Flora Fashion",url:"https://flora-fashion-hijab.vercel.app",category:"E-COMMERCE / FASHION",order:1,published:true},
  {id:"hik-dev",name:"HIK-DEV",url:"https://karimmohammedkadry-alt.github.io/HIK-DEV/",category:"TECH / DEVELOPMENT",order:2,published:true},
  {id:"water",name:"WATER",url:"https://karimmohammedkadry-alt.github.io/WATER/",category:"BRAND / PRODUCT",order:3,published:true},
  {id:"arkan-real-estate",name:"Arkan Real Estate",url:"https://arkanrealestate.vercel.app/",category:"REAL ESTATE / LUXURY",order:4,published:true},
  {id:"roua",name:"Roua",url:"https://roua-two.vercel.app/",category:"WEB EXPERIENCE",order:5,published:true},
  {id:"doco",name:"Doco",url:"https://doco-omega.vercel.app/",category:"WEB / DIGITAL",order:6,published:true},
  {id:"athar",name:"Athar",url:"https://athar-eosin-tau.vercel.app/",category:"ARCHITECTURE / DESIGN",order:7,published:true}
];

function status(el, message, type="") { el.textContent=message; el.className="status "+type; }
function safeUrl(value) {
  try { const u=new URL(value); return u.protocol==="https:" ? u.href : ""; } catch { return ""; }
}
function escapeHtml(value="") { return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button=loginForm.querySelector("button[type=submit]");
  button.disabled=true;
  status($("#login-status"),"Checking credentials…");
  try {
    const data=new FormData(loginForm);
    await signInWithEmailAndPassword(auth,data.get("email"),data.get("password"));
    loginForm.reset();
  } catch (error) {
    status($("#login-status"),"Login failed. Check the email and password, then try again.","error");
  } finally { button.disabled=false; }
});

$("#logout").addEventListener("click",()=>signOut(auth));
$("#create-project-button").addEventListener("click",()=>{resetForm();showDashboardPage("new-project");});
$("#cancel-edit").addEventListener("click",resetForm);

onAuthStateChanged(auth, async user => {
  currentUser = user || null;
  if (!user) {
    currentRole = "guest";
    clearTimeout(sessionIdleTimer);
    loginView.classList.remove("hidden");
    dashboardView.classList.add("hidden");
    $("#logout").classList.add("hidden");
    return;
  }
  const tokenInfo = await user.getIdTokenResult();
  currentRole = user.uid === OWNER_UID ? "owner" : (tokenInfo.claims.codexRole || "guest");
  if (!["owner","admin","editor"].includes(currentRole)) {
    status($("#login-status"),"This account does not have dashboard access.","error");
    await signOut(auth);
    return;
  }
  document.querySelectorAll('[data-page="accounts"]').forEach(el=>el.classList.toggle("hidden",currentRole!=="owner"));
  document.querySelectorAll('[data-page="portfolio-settings"]').forEach(el=>el.classList.toggle("hidden",!["owner","admin"].includes(currentRole)));
  document.querySelectorAll('[data-page="analytics"]').forEach(el=>el.classList.toggle("hidden",!["owner","admin"].includes(currentRole)));
  loginView.classList.add("hidden");
  dashboardView.classList.remove("hidden");
  $("#logout").classList.remove("hidden");
  armDashboardSession();
  await loadProjects();
  await loadAnalytics().catch(()=>{});
  await loadPortfolioSettings();
  applyTheme(localStorage.getItem("codex-admin-theme") || "codex");
  showDashboardPage(location.hash.replace(/^#/,"") || "overview");
});

async function loadProjects() {
  list.innerHTML='<p class="muted">Loading archive…</p>';
  try {
    let snapshot=await getDocs(projectsRef);
    if (snapshot.empty) {
      const batch=writeBatch(db);
      starterProjects.forEach(p=>{ const {id,...data}=p; batch.set(doc(db,"projects",id),data); });
      await batch.commit();
      snapshot=await getDocs(projectsRef);
    }
    projects=snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.order||999)-(b.order||999));
    renderProjects();
  } catch(error) {
    list.innerHTML='<p class="status error">Could not load projects. Check the Firestore rules and admin UID.</p>';
  }
}

const PROJECT_ART = {"water":"https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=480&q=82","arkan-real-estate":"https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=480&q=82","roua":"https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=480&q=82","doco":"https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=480&q=82","athar":"https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=480&q=82"};
function projectArtwork(project){
  if(project.image)return project.image;
  if(project.id==="flora-fashion"||project.id==="hik-dev")return "https://s.wordpress.com/mshots/v1/"+encodeURIComponent(project.url||"")+"?w=180";
  return PROJECT_ART[project.id]||"https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=480&q=82";
}
function renderProjects() {
  const published=projects.filter(p=>p.published===true).length;
  $("#total-count").textContent=String(projects.length).padStart(2,"0");
  $("#published-count").textContent=String(published).padStart(2,"0");
  $("#draft-count").textContent=String(projects.length-published).padStart(2,"0");
  $("#list-count").textContent=String(projects.length).padStart(2,"0");
  const visible=projects.filter(p=>(activeFilter==="all"||(activeFilter==="published"&&p.published)||(activeFilter==="draft"&&!p.published))&&((p.name||"").toLowerCase().includes(searchTerm)||(p.category||"").toLowerCase().includes(searchTerm)));
  if (!visible.length) { list.innerHTML='<p class="muted">No matching projects.</p>'; renderActivity(); return; }
  list.innerHTML=visible.map((p,i)=>`
    <article class="project-row"><span class="project-number">${String(i+1).padStart(2,"0")}</span><img class="project-thumb" src="${escapeHtml(projectArtwork(p))}" alt="" loading="lazy"><div><div class="project-name">${escapeHtml(p.name)}</div><span class="project-meta">${escapeHtml(p.category||"PROJECT")} · ${escapeHtml(p.url||"")}</span></div><div class="project-actions"><span class="state ${p.published?"":"draft"}">${p.published?"LIVE":"DRAFT"}</span><a class="project-visit" href="${escapeHtml(safeUrl(p.url)||"#")}" target="_blank" rel="noopener noreferrer" aria-label="Visit ${escapeHtml(p.name)} website">VISIT ↗</a><button type="button" data-edit="${escapeHtml(p.id)}">EDIT</button><button type="button" data-delete="${escapeHtml(p.id)}">DELETE</button></div></article>`).join("");
  list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editProject(b.dataset.edit)));
  list.querySelectorAll("[data-delete]").forEach(b=>{if(currentRole==="editor"){b.classList.add("hidden");return;}b.addEventListener("click",()=>removeProject(b.dataset.delete));});
  renderActivity();
  loadAnalytics().catch(()=>{});
}

function resetForm() {
  projectForm.reset();
  projectForm.elements.id.value="";
  projectForm.elements.order.value=String(projects.length+1);
  projectForm.elements.published.checked=true;
  $("#form-kicker").textContent="PROJECT / CREATE";
  $("#form-title").innerHTML="Add something<br><em>new.</em>";
  $("#save-project").textContent="SAVE PROJECT ↗";
  status($("#form-status"),"");
}
function editProject(id) {
  const p=projects.find(item=>item.id===id); if(!p)return;
  projectForm.elements.id.value=p.id;
  projectForm.elements.name.value=p.name||"";
  projectForm.elements.url.value=p.url||"";
  projectForm.elements.category.value=p.category||"";
  projectForm.elements.image.value=p.image||"";
  const preview=$("#image-preview"); if(preview && p.image){preview.src=p.image;preview.classList.remove("hidden");}else if(preview){preview.removeAttribute("src");preview.classList.add("hidden");}
  projectForm.elements.order.value=p.order||1;
  projectForm.elements.published.checked=p.published===true;
  $("#form-kicker").textContent="PROJECT / EDIT";
  $("#form-title").innerHTML="Refine the<br><em>details.</em>";
  $("#save-project").textContent="UPDATE PROJECT ↗";
  $("#form-status").scrollIntoView({behavior:"smooth",block:"nearest"});
}
projectForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const f=projectForm.elements;
  const url=safeUrl(f.url.value);
  const image=f.image.value.trim()?safeUrl(f.image.value.trim()):"";
  if(!url || (f.image.value.trim()&&!image)) { status($("#form-status"),"Use valid HTTPS links for the project and image.","error"); return; }
  const data={name:f.name.value.trim(),url,category:f.category.value.trim(),image,order:Number(f.order.value),published:f.published.checked,updatedAt:new Date().toISOString()};
  if(!data.name||!data.category||!Number.isFinite(data.order)||data.order<1){status($("#form-status"),"Complete the required fields.","error");return;}
  const button=$("#save-project");button.disabled=true;
  try {
    const selectedFile=f.imageFile.files?.[0];
    if(selectedFile){
      status($("#upload-status"),"Uploading image…");
      const safeName=selectedFile.name.replace(/[^a-zA-Z0-9._-]/g,"-").slice(-80);
      const imageRef=storageRef(storage,`project-images/${currentUser.uid}/${Date.now()}-${safeName}`);
      await uploadBytes(imageRef,selectedFile,{contentType:selectedFile.type,cacheControl:"public,max-age=31536000"});
      data.image=await getDownloadURL(imageRef);
    }
    if(f.id.value) await updateDoc(doc(db,"projects",f.id.value),data);
    else await addDoc(projectsRef,data);
    status($("#form-status"),"Saved successfully.","success");
    status($("#upload-status"),"");
    await loadProjects();resetForm();
  } catch(error) { status($("#form-status"),"Save failed. Check your connection and Firestore rules.","error"); }
  finally { button.disabled=false; }
});
async function removeProject(id) {
  const p=projects.find(item=>item.id===id); if(!p||!confirm(`Delete "${p.name}" from the portfolio?`))return;
  try { await deleteDoc(doc(db,"projects",id)); await loadProjects(); }
  catch(error) { alert("Delete failed. Check Firestore permissions."); }
}

const searchInput=$("#project-search");if(searchInput)searchInput.addEventListener("input",()=>{searchTerm=searchInput.value.trim().toLowerCase();renderProjects();});
const filterSelect=$("#project-filter");if(filterSelect)filterSelect.addEventListener("change",()=>{activeFilter=filterSelect.value;renderProjects();});
function renderActivity(){const target=$("#activity-list");if(!target)return;const recent=[...projects].filter(p=>p.updatedAt).sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,6);if(!recent.length){target.innerHTML='<p class="muted">Edits will appear here after projects are updated.</p>';return;}target.innerHTML=recent.map(p=>{const d=new Date(p.updatedAt);return '<div class="activity-item"><span>'+escapeHtml(p.name||"Untitled")+'</span><small>'+escapeHtml(Number.isNaN(d.getTime())?"Updated":d.toLocaleString())+'</small></div>';}).join("");}


// Page navigation: keep all pages inside the same workspace column.
let pageTransitionTimer=null;
function animateDashboardPage(){
  const transition=$("#page-transition");
  if(transition){
    transition.classList.add("is-active");
    window.clearTimeout(pageTransitionTimer);
    pageTransitionTimer=window.setTimeout(()=>transition.classList.remove("is-active"),360);
  }
  const progress=$("#route-progress");
  if(progress){progress.classList.remove("is-loading");void progress.offsetWidth;progress.classList.add("is-loading");}
  const active=document.querySelector(".settings-page:not(.hidden),#page-overview:not(.hidden)");
  if(active){active.classList.remove("page-enter");void active.offsetWidth;active.classList.add("page-enter");}
  if(progress){window.setTimeout(()=>progress.classList.remove("is-loading"),520);}
  const revealTargets=active?.querySelectorAll(".settings-card,.stats article,.workspace,.welcome-strip,.activity-panel,.analytics-stats article");
  if(revealTargets?.length){
    if(!("IntersectionObserver" in window)){revealTargets.forEach(el=>el.classList.add("dash-revealed"));return;}
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add("dash-revealed");observer.unobserve(entry.target);}
    }),{threshold:.08});
    revealTargets.forEach((el,index)=>{el.classList.remove("dash-revealed");el.style.setProperty("--reveal-delay",Math.min(index,5)*45+"ms");observer.observe(el);});
  }
}
function showDashboardPage(page){
  const allowed=["overview","projects","new-project","appearance","shortcuts","portfolio-settings","notifications","accounts","security","analytics"];
  if(!allowed.includes(page))page="overview";
  if(page==="accounts"&&currentRole!=="owner")page="overview";
  if(["portfolio-settings","analytics"].includes(page)&&!["owner","admin"].includes(currentRole))page="overview";
  document.querySelectorAll(".side-link[data-page]").forEach(item=>item.classList.toggle("active",item.dataset.page===page));
  const overview=$("#page-overview");
  const settings=["appearance","shortcuts","portfolio-settings","notifications","accounts","security","analytics"];
  settings.forEach(name=>$("#page-"+name)?.classList.toggle("hidden",name!==page));
  overview?.classList.toggle("hidden",settings.includes(page));
  if(page==="projects")$("#archive")?.scrollIntoView({behavior:"smooth",block:"start"});
  else if(page==="new-project")$("#editor")?.scrollIntoView({behavior:"smooth",block:"start"});
  else window.scrollTo({top:0,behavior:"smooth"});
  if(page==="analytics"&&["owner","admin"].includes(currentRole))loadAnalytics().catch(()=>{});
  animateDashboardPage();
  playUiSound("nav");
  if(location.hash!=="#"+page)history.replaceState(null,"","#"+page);
}
document.querySelectorAll(".side-link[data-page]").forEach(link=>link.addEventListener("click",event=>{
  event.preventDefault();
  showDashboardPage(link.dataset.page);
}));

const THEMES=["codex","dark","black","white","light","navy"];

const DEFAULT_SHORTCUTS={overview:"alt+1",projects:"alt+2",analytics:"alt+3","new-project":"alt+n",search:"ctrl+k"};
function readShortcuts(){try{return {...DEFAULT_SHORTCUTS,...JSON.parse(localStorage.getItem("codex-shortcuts")||"{}")};}catch{return {...DEFAULT_SHORTCUTS};}}
let dashboardShortcuts=readShortcuts();
const shortcutLabel=value=>value.split("+").map(part=>({ctrl:"Ctrl",alt:"Alt",shift:"Shift",meta:"⌘"}[part]||part.toUpperCase())).join(" + ");
function renderShortcuts(){
  document.querySelectorAll("[data-shortcut]").forEach(button=>button.textContent=shortcutLabel(dashboardShortcuts[button.dataset.shortcut]||DEFAULT_SHORTCUTS[button.dataset.shortcut]));
}
document.querySelectorAll("[data-shortcut]").forEach(button=>button.addEventListener("click",()=>{
  const action=button.dataset.shortcut;
  button.textContent="PRESS KEYS…";
  const capture=event=>{
    event.preventDefault();event.stopPropagation();
    if(["Alt","Control","Shift","Meta"].includes(event.key))return;
    const parts=[];if(event.ctrlKey)parts.push("ctrl");if(event.altKey)parts.push("alt");if(event.shiftKey)parts.push("shift");if(event.metaKey)parts.push("meta");
    const key=event.key.toLowerCase();
    if(["escape","tab"].includes(key)){document.removeEventListener("keydown",capture,true);renderShortcuts();return;}
    parts.push(key.length===1?key:key.replace(/^arrow/,""));
    const combo=parts.join("+");
    if(Object.entries(dashboardShortcuts).some(([other,value])=>other!==action&&value===combo)){
      status($("#shortcut-status"),"That shortcut is already assigned. Choose another combination.","error");
      document.removeEventListener("keydown",capture,true);renderShortcuts();return;
    }
    dashboardShortcuts[action]=combo;
    localStorage.setItem("codex-shortcuts",JSON.stringify(dashboardShortcuts));
    status($("#shortcut-status"),"Shortcut saved.","success");
    document.removeEventListener("keydown",capture,true);renderShortcuts();
  };
  document.addEventListener("keydown",capture,true);
}));
$("#reset-shortcuts")?.addEventListener("click",()=>{
  dashboardShortcuts={...DEFAULT_SHORTCUTS};localStorage.setItem("codex-shortcuts",JSON.stringify(dashboardShortcuts));renderShortcuts();status($("#shortcut-status"),"Default shortcuts restored.","success");
});
renderShortcuts();
document.addEventListener("keydown",event=>{
  if(event.repeat||event.isComposing)return;
  const target=event.target;
  const typing=target&&(["INPUT","TEXTAREA","SELECT"].includes(target.tagName)||target.isContentEditable);
  const parts=[];if(event.ctrlKey)parts.push("ctrl");if(event.altKey)parts.push("alt");if(event.shiftKey)parts.push("shift");if(event.metaKey)parts.push("meta");
  const key=event.key.toLowerCase();parts.push(key.length===1?key:key.replace(/^arrow/,""));
  const combo=parts.join("+");
  const action=Object.keys(dashboardShortcuts).find(name=>dashboardShortcuts[name]===combo);
  if(!action)return;
  if(typing&&action!=="search")return;
  event.preventDefault();
  if(action==="search"){const field=$("#project-search")||$("#portfolio-search")||$("#archive-search")||$("#project-filter-search");field?.focus();return;}
  showDashboardPage(action);
});
function applyTheme(theme){
  if(!THEMES.includes(theme))theme="codex";
  document.documentElement.dataset.adminTheme=theme;
  localStorage.setItem("codex-admin-theme",theme);
  const toggle=$("#theme-toggle");
  if(toggle){toggle.textContent=theme==="light"||theme==="white"?"◐ DARK":"☼ LIGHT";toggle.setAttribute("aria-label","Current theme: "+theme);}
  document.querySelectorAll("[data-theme-choice]").forEach(b=>b.classList.toggle("selected",b.dataset.themeChoice===theme));
}
$("#theme-toggle")?.addEventListener("click",()=>applyTheme(["light","white"].includes(document.documentElement.dataset.adminTheme)?"codex":"light"));
document.querySelectorAll("[data-theme-choice]").forEach(b=>b.addEventListener("click",()=>applyTheme(b.dataset.themeChoice)));

const imageFileInput=projectForm.elements.imageFile;
imageFileInput?.addEventListener("change",()=>{
  const file=imageFileInput.files?.[0], preview=$("#image-preview");
  if(!file||!preview)return;
  if(!["image/jpeg","image/png","image/webp","image/avif","image/gif"].includes(file.type)||file.size>5*1024*1024){imageFileInput.value="";status($("#form-status"),"Choose JPG, PNG, WEBP, AVIF or GIF under 5 MB.","error");return;}
  preview.src=URL.createObjectURL(file);preview.classList.remove("hidden");
});

async function loadPortfolioSettings(){
  const form=$("#portfolio-settings-form"); if(!form)return;
  try{
    const snap=await getDoc(doc(db,"settings","portfolio"));
    if(snap.exists()){const v=snap.data();for(const key of ["title","description","instagram","tiktok"])if(form.elements[key])form.elements[key].value=v[key]||"";}
  }catch(error){status($("#portfolio-settings-status"),"Could not load settings. Check Firestore permissions.","error");}
}
$("#portfolio-settings-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget;
  const data={title:f.elements.title.value.trim(),description:f.elements.description.value.trim(),instagram:safeUrl(f.elements.instagram.value),tiktok:safeUrl(f.elements.tiktok.value),updatedAt:new Date().toISOString()};
  try{await setDoc(doc(db,"settings","portfolio"),data,{merge:true});status($("#portfolio-settings-status"),"Portfolio settings saved.","success");}
  catch(error){status($("#portfolio-settings-status"),"Save failed. Check Firestore rules for settings/portfolio.","error");}
});

$("#password-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget;
  const current=f.elements.currentPassword.value,newPass=f.elements.newPassword.value;
  if(newPass!==f.elements.confirmPassword.value){status($("#password-status"),"New passwords do not match.","error");return;}
  if(newPass.length<12 || !/[a-z]/.test(newPass) || !/[A-Z]/.test(newPass) || !/[0-9]/.test(newPass) || !/[^A-Za-z0-9]/.test(newPass)){status($("#password-status"),"Use 12+ characters with uppercase, lowercase, a number and a symbol.","error");return;}
  try{
    const credential=EmailAuthProvider.credential(currentUser.email,current);
    await reauthenticateWithCredential(currentUser,credential);
    await updatePassword(currentUser,newPass);f.reset();status($("#password-status"),"Password updated successfully.","success");
  }catch(error){status($("#password-status"),"Could not update password. Check the current password and sign in again if needed.","error");}
});

$("#account-form")?.addEventListener("submit",async event=>{
  event.preventDefault();const f=event.currentTarget,button=f.querySelector("button[type=submit]");button.disabled=true;
  try{
    const token=await currentUser.getIdToken();
    const response=await fetch("/api/admin/users",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({email:f.elements.email.value.trim(),password:f.elements.password.value,role:f.elements.role.value})});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||"Server setup is incomplete.");
    f.reset();status($("#account-status"),"Account created successfully.","success");
  }catch(error){status($("#account-status"),error.message||"Account creation failed.","error");}
  finally{button.disabled=false;}
});


// Optional interface sounds: only enabled after an explicit user action.
let codexAudioContext = null;
let soundEnabled = localStorage.getItem("codex-admin-sound") === "on";
function syncSoundButton() {
  const button = $("#sound-toggle");
  if (!button) return;
  button.textContent = soundEnabled ? "♫ SOUND ON" : "♫ SOUND OFF";
  button.setAttribute("aria-pressed", String(soundEnabled));
}
function playUiSound(kind = "tap") {
  if (!soundEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!codexAudioContext) codexAudioContext = new AudioContextClass();
    if (codexAudioContext.state === "suspended") codexAudioContext.resume();
    const oscillator = codexAudioContext.createOscillator();
    const gain = codexAudioContext.createGain();
    const now = codexAudioContext.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(kind === "success" ? 660 : kind === "nav" ? 440 : 520, now);
    oscillator.frequency.exponentialRampToValueAtTime(kind === "success" ? 880 : kind === "nav" ? 520 : 390, now + .07);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(.035, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .12);
    oscillator.connect(gain);
    gain.connect(codexAudioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + .13);
  } catch (error) { /* Sound must never block an action. */ }
}
syncSoundButton();
$("#sound-toggle")?.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  localStorage.setItem("codex-admin-sound", soundEnabled ? "on" : "off");
  syncSoundButton();
  if (soundEnabled) playUiSound("success");
});
document.addEventListener("click", event => {
  if (event.target.closest("button,.side-link,.project-visit")) {
    playUiSound(event.target.closest(".side-link") ? "nav" : "tap");
  }
});


// Idle session protection: sign out after 25 minutes without user activity.
let sessionIdleTimer = null;
function armDashboardSession() {
  clearTimeout(sessionIdleTimer);
  if (!currentUser) return;
  sessionIdleTimer = setTimeout(async () => {
    status($("#login-status"), "Your dashboard session expired after inactivity. Sign in again.", "error");
    await signOut(auth);
  }, 25 * 60 * 1000);
}
["pointerdown","keydown","touchstart","scroll"].forEach(eventName => {
  window.addEventListener(eventName, () => {
    if (currentUser && !dashboardView.classList.contains("hidden")) armDashboardSession();
  }, { passive: true });
});


const analyticsRef=collection(db,"analyticsEvents");
async function loadAnalytics(){
  const target=$("#analytics-project-list");
  if(target)target.innerHTML='<p class="muted">Loading analytics…</p>';
  try{
    const snapshot=await getDocs(analyticsRef);
    const events=snapshot.docs.map(d=>d.data());
    const portfolioViews=events.filter(e=>e.type==="portfolio_view");
    const uniquePortfolioVisitors=new Set(portfolioViews.map(e=>e.visitorId).filter(Boolean)).size;
    const outboundClicks=events.filter(e=>e.type==="project_visit");
    const siteViews=events.filter(e=>e.type==="project_site_view");
    const uniqueSiteVisitors=new Set(siteViews.map(e=>e.projectId+"::"+e.visitorId).filter(Boolean)).size;
    const perProject={};
    const clicksByProject={};
    siteViews.forEach(e=>{const key=e.projectId||"unknown";if(!perProject[key])perProject[key]=new Set();if(e.visitorId)perProject[key].add(e.visitorId);});
    outboundClicks.forEach(e=>{const key=e.projectId||"unknown";clicksByProject[key]=(clicksByProject[key]||0)+1;});
    const set=(selector,value)=>{const el=$(selector);if(el)el.textContent=String(value).padStart(2,"0");};
    set("#portfolio-views",uniquePortfolioVisitors);
    set("#project-visits",outboundClicks.length);
    set("#project-site-visitors",uniqueSiteVisitors);
    set("#analytics-total-views",portfolioViews.length);
    set("#analytics-unique-visitors",uniquePortfolioVisitors);
    set("#analytics-total-clicks",outboundClicks.length);
    set("#analytics-site-visitors",uniqueSiteVisitors);
    set("#analytics-tracked-projects",new Set([...Object.keys(perProject),...Object.keys(clicksByProject)]).size);
    const overviewStatus=$("#overview-analytics-status");
    if(overviewStatus)overviewStatus.textContent="Analytics synced · "+new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})+" · unique browser IDs, not verified people";
    const summary=$("#analytics-summary");
    if(summary)summary.textContent=uniquePortfolioVisitors+" unique browsers · "+portfolioViews.length+" portfolio visits (one per browser session) · "+outboundClicks.length+" outbound clicks";
    const trend=$("#analytics-trend");
    const weekTotal=$("#analytics-week-total");
    if(trend){
      const days=Array.from({length:7},(_,i)=>{const date=new Date();date.setHours(0,0,0,0);date.setDate(date.getDate()-(6-i));return date;});
      const counts=days.map(day=>portfolioViews.filter(event=>{
        const stamp=event.createdAt?.toDate?event.createdAt.toDate():event.createdAt?.seconds?new Date(event.createdAt.seconds*1000):null;
        return stamp&&stamp.toDateString()===day.toDateString();
      }).length);
      const max=Math.max(1,...counts);
      trend.innerHTML=days.map((day,i)=>'<div class="trend-day"><span class="trend-bar-track"><i style="height:'+Math.max(4,counts[i]/max*100)+'%"></i></span><b>'+counts[i]+'</b><small>'+day.toLocaleDateString(undefined,{weekday:"short"}).toUpperCase()+'</small></div>').join("");
      if(weekTotal)weekTotal.textContent=counts.reduce((sum,n)=>sum+n,0)+" VIEWS";
    }
    if(target){
      const ordered=[...projects].sort((a,b)=>(clicksByProject[b.id]||0)-(clicksByProject[a.id]||0));
      target.innerHTML=ordered.map((p,i)=>'<div class="analytics-project-row"><span>'+String(i+1).padStart(2,"0")+'</span><strong>'+escapeHtml(p.name)+'</strong><b>'+(clicksByProject[p.id]||0)+' <small>CLICKS</small> · '+(perProject[p.id]?.size||0)+' <small>SITE VISITORS*</small></b><a href="'+escapeHtml(safeUrl(p.url)||"#")+'" target="_blank" rel="noopener noreferrer">VISIT ↗</a></div>').join("")||'<p class="muted">No projects to report yet.</p>';
    }
  }catch(error){
    const overviewStatus=$("#overview-analytics-status");
    if(overviewStatus)overviewStatus.textContent="Analytics unavailable · Firestore read failed. Check the signed-in role and analyticsEvents read rules.";
    ["#portfolio-views","#project-visits","#project-site-visitors","#analytics-total-views","#analytics-unique-visitors","#analytics-total-clicks","#analytics-site-visitors","#analytics-tracked-projects"].forEach(selector=>{const el=$(selector);if(el)el.textContent="—";});
    if(target)target.innerHTML='<p class="status error">Analytics unavailable. Firestore denied the analyticsEvents read. Check Owner/Admin access and Firestore rules.</p>';
  }
}
$("#refresh-analytics")?.addEventListener("click",loadAnalytics);

$("#telegram-test")?.addEventListener("click",async()=>{
  const button=$("#telegram-test");button.disabled=true;status($("#telegram-status"),"Sending test notification…");
  try{
    const response=await fetch("https://protoflio-codex.vercel.app/api/telegram-visit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({page:"test",title:"Dashboard test"})});
    const result=await response.json().catch(()=>({}));
    if(response.ok&&result.sent)status($("#telegram-status"),"Test message sent. Check your Telegram bot chat.","success");
    else if(result.configured===false)status($("#telegram-status"),"Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel, then redeploy.","error");
    else status($("#telegram-status"),"Could not send the test. Check the Vercel function logs and bot setup.","error");
  }catch(error){status($("#telegram-status"),"Notification endpoint unavailable. Wait for the Vercel deployment to finish.","error");}
  finally{button.disabled=false;}
});
