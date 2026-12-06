import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const script = document.querySelector('script[data-project-id][src*="site-tracker.js"]');
if (script) {
  const projectId = (script.dataset.projectId || "").trim().slice(0, 120);
  const projectName = (script.dataset.projectName || projectId).trim().slice(0, 70);
  if (projectId) {
    try {
      const visitorKey = "codex-site-visitor-id";
      let visitorId = localStorage.getItem(visitorKey);
      if (!visitorId) {
        visitorId = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)) + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(visitorKey, visitorId);
      }
      const sessionKey = "codex-site-view-" + projectId;
      if (sessionStorage.getItem(sessionKey) !== "1") {
        sessionStorage.setItem(sessionKey, "1");
        const app = initializeApp(firebaseConfig, "codex-tracker-" + projectId);
        const db = getFirestore(app);
        addDoc(collection(db, "analyticsEvents"), {
          type: "project_site_view",
          projectId,
          projectName,
          visitorId,
          createdAt: serverTimestamp()
        }).catch(() => {});
      }
    } catch (error) {
      // Analytics is optional; it must never block the website.
    }
  }
}
