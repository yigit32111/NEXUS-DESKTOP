// A connection indicator only. No artificial delay and no local sign-in form.
// Replacing the history entry keeps Back from returning to a launcher.
const login = "https://nexus-ifn5.onrender.com/login";
const status = document.querySelector('[role="status"]');
const retry = document.querySelector("button");
const en = !navigator.language.toLowerCase().startsWith("tr");
document.documentElement.lang = en ? "en" : "tr";
retry.textContent = en ? "Try again" : "Tekrar dene";
let timer;
function failed(message) {
  clearTimeout(timer);
  status.textContent = message;
  retry.hidden = false;
}

function offline() {
  failed(en ? "You’re offline. Check your connection." : "İnternet bağlantını kontrol et.");
}

function connect() {
  if (!navigator.onLine) return offline();
  clearTimeout(timer);
  retry.hidden = true;
  status.textContent = en ? "Connecting to Nexus…" : "Nexus’a bağlanılıyor…";
  timer = setTimeout(() => failed(en ? "Nexus is taking longer than usual." : "Bağlantı beklenenden uzun sürüyor."), 12000);
  window.location.replace(login);
}

retry.addEventListener("click", connect);
window.addEventListener("offline", offline);
window.addEventListener("online", connect);
connect();
