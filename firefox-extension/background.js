// background.js
// Versão A: bloqueio, logs, listas personalizadas, cálculo de pontuação.

const defaultTrackers = [
  "doubleclick.net",
  "google-analytics.com",
  "googlesyndication.com",
  "facebook.net",
  "facebook.com",
  "adsystem.com",
  "adservice.google.com",
  "ads.youtube.com"
];

// Estrutura de logs por aba
const blockedByTab = {}; // tabId -> [{url, time, tracker}]

// Carrega lista de bloqueio personalizada (se existir)
async function getBlockList() {
  const data = await browser.storage.local.get({ blockList: defaultTrackers });
  return data.blockList;
}

// Registra bloqueio
function registerBlock(tabId, url, tracker) {
  const id = tabId != null && tabId >= 0 ? tabId : "no-tab";
  if (!blockedByTab[id]) blockedByTab[id] = [];
  blockedByTab[id].push({ url, tracker, time: new Date().toISOString() });
}

// Listener que bloqueia requisições para domínios em blockList
browser.webRequest.onBeforeRequest.addListener(
  async function (details) {
    try {
      const url = details.url || "";
      const blockList = await getBlockList();
      for (let t of blockList) {
        if (!t) continue;
        if (url.includes(t)) {
          const tabId = details.tabId != null ? details.tabId : "no-tab";
          registerBlock(tabId, url, t);
          console.log("[Anti-Rastreador] Bloqueado:", url, "por", t);
          return { cancel: true };
        }
      }
    } catch (e) {
      console.error("Erro no webRequest listener:", e);
    }
    return {};
  },
  { urls: ["<all_urls>"] },
  ["blocking"]
);

// Responde a mensagens do popup/content/options
browser.runtime.onMessage.addListener(async (message, sender) => {
  if (!message || !message.type) return;

  if (message.type === "getBlockedForTab") {
    const tabId = message.tabId != null ? message.tabId : (sender.tab ? sender.tab.id : "no-tab");
    return Promise.resolve({ blocked: blockedByTab[tabId] || [] });
  }

  if (message.type === "clearBlockedForTab") {
    const tabId = message.tabId != null ? message.tabId : (sender.tab ? sender.tab.id : "no-tab");
    blockedByTab[tabId] = [];
    return Promise.resolve({ ok: true });
  }

  if (message.type === "getBlockList") {
    const bl = await getBlockList();
    return Promise.resolve({ blockList: bl });
  }

  if (message.type === "setBlockList") {
    await browser.storage.local.set({ blockList: message.blockList || [] });
    return Promise.resolve({ ok: true });
  }

  if (message.type === "log") {
    console.log("[Anti-Rastreador - log]", message.data);
    return;
  }
});
