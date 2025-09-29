// content.js
// Injetado em cada página. Coleta storage, cookies (via mensagem para popup que pedirá), instala hooks via injected.js

(function() {
  // Injeta um script no contexto da página para interceptar canvas/indexedDB etc.
  function injectScript(file) {
    try {
      const s = document.createElement('script');
      s.src = browser.runtime.getURL(file);
      s.onload = function() { this.remove(); };
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {
      console.warn("Falha ao injetar script:", e);
    }
  }

  // coleta local/session storage (tentativa segura)
  let localKeys = [];
  let sessionKeys = [];
  try { localKeys = Object.keys(localStorage); } catch(e) { localKeys = ["error_access_localStorage"]; }
  try { sessionKeys = Object.keys(sessionStorage); } catch(e) { sessionKeys = ["error_access_sessionStorage"]; }

  const pageUrl = location.href;
  const pageHost = location.host;

  // Envia armazenamento básico ao background/popup
  browser.runtime.sendMessage({
    type: "storageInfo",
    url: pageUrl,
    host: pageHost,
    local: localKeys,
    session: sessionKeys
  }).catch(()=>{});

  // Injeta o arquivo que sobrescreve APIs (canvas, indexedDB open, etc.)
  injectScript("injected.js");

  // Também tenta coletar cookies via message (popup pode executar script para requisitar cookies com permissões)
  // Aviso simples para popup que a content script está ativa
  browser.runtime.sendMessage({ type: "contentReady", url: pageUrl, host: pageHost }).catch(()=>{});
})();
