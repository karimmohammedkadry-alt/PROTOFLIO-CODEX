import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const script = document.querySelector('script[data-codex-project]');
const projectId = String(script?.dataset.codexProject || "").trim().slice(0, 120);
const projectName = String(script?.dataset.codexProjectName || projectId).trim().slice(0, 70);
if (projectId) {
  try {
    const app = initializeApp(firebaseConfig, "codex-tracker-" + projectId);
    const db = getFirestore(app);
    let visitorId = localStorage.getItem("codex-visitor-id");
    if (!visitorId) {
      visitorId = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)) + Math.random().toString(36).slice(2, 8);
      localStorage.setItem("codex-visitor-id", visitorId);
    }
    const sessionKey = "codex-project-view-" + projectId;
    if (sessionStorage.getItem(sessionKey) !== "1") {
      addDoc(collection(db, "analyticsEvents"), {
        type: "project_site_view",
        projectId,
        projectName,
        visitorId,
        createdAt: serverTimestamp()
      }).then(() => sessionStorage.setItem(sessionKey, "1"))
        .catch(error => console.warn("CODEX project analytics write failed:", error));
      fetch("https://karimmohammedkadry-alt.github.io/PROTOFLIO-CODEX/api/telegram-visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page: "project", projectName })
      }).catch(() => {});
    }
  } catch (error) {
    console.warn("CODEX tracker unavailable:", error);
  }
}
