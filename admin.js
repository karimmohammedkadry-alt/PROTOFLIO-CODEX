import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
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
$("#new-project").addEventListener("click",resetForm);
$("#cancel-edit").addEventListener("click",resetForm);

onAuthStateChanged(auth, async user => {
  if (!user) {
    loginView.classList.remove("hidden");
    dashboardView.classList.add("hidden");
    $("#logout").classList.add("hidden");
    return;
  }
  loginView.classList.add("hidden");
  dashboardView.classList.remove("hidden");
  $("#logout").classList.remove("hidden");
  await loadProjects();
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

function renderProjects() {
  const published=projects.filter(p=>p.published===true).length;
  $("#total-count").textContent=String(projects.length).padStart(2,"0");
  $("#published-count").textContent=String(published).padStart(2,"0");
  $("#draft-count").textContent=String(projects.length-published).padStart(2,"0");
  $("#list-count").textContent=String(projects.length).padStart(2,"0");
  const visible=projects.filter(p=>(activeFilter==="all"||(activeFilter==="published"&&p.published)||(activeFilter==="draft"&&!p.published))&&((p.name||"").toLowerCase().includes(searchTerm)||(p.category||"").toLowerCase().includes(searchTerm)));
  if (!visible.length) { list.innerHTML='<p class="muted">No matching projects.</p>'; renderActivity(); return; }
  list.innerHTML=visible.map((p,i)=>`
    <article class="project-row"><span class="project-number">${String(i+1).padStart(2,"0")}</span><img class="project-thumb" src="${escapeHtml(p.image||("https://s.wordpress.com/mshots/v1/"+encodeURIComponent(p.url||"")+"?w=180"))}" alt="" loading="lazy"><div><div class="project-name">${escapeHtml(p.name)}</div><span class="project-meta">${escapeHtml(p.category||"PROJECT")} · ${escapeHtml(p.url||"")}</span></div><div class="project-actions"><span class="state ${p.published?"":"draft"}">${p.published?"LIVE":"DRAFT"}</span><button type="button" data-edit="${p.id}">EDIT</button><button type="button" data-delete="${p.id}">DELETE</button></div></article>`).join("");
  list.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>editProject(b.dataset.edit)));
  list.querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>removeProject(b.dataset.delete)));
  renderActivity();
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
    if(f.id.value) await updateDoc(doc(db,"projects",f.id.value),data);
    else await addDoc(projectsRef,data);
    status($("#form-status"),"Saved successfully.","success");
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
