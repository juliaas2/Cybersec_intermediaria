// popup.js
async function getActiveTabId() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0] ? tabs[0].id : null;
}

async function refresh() {
  const blockedListDiv = document.getElementById('blockedList');
  const storageInfoDiv = document.getElementById('storageInfo');
  const scoreDiv = document.getElementById('score');

  blockedListDiv.textContent = 'Carregando...';
  storageInfoDiv.textContent = 'Coletando dados...';
  scoreDiv.textContent = 'Pontuação: --';

  const tabId = await getActiveTabId();

  // Pega bloqueios do background
  const resp = await browser.runtime.sendMessage({ type: 'getBlockedForTab', tabId });
  const blocked = resp && resp.blocked ? resp.blocked : [];
  if (blocked.length === 0) {
    blockedListDiv.innerHTML = '<i>Nenhum bloqueio registrado nesta aba.</i>';
  } else {
    blockedListDiv.innerHTML = blocked.map(b => `<div>${b.time} — <small>${b.tracker} — ${b.url}</small></div>`).join('');
  }

  // Solicita dados da content script: vamos executar um pequeno snippet na aba para coletar cookies e forçar envio
  let storageData = null;
  try {
    if (tabId != null) {
      await browser.tabs.executeScript(tabId, {
        code: `
          (function(){
            try {
              const local = (function(){try{return Object.keys(localStorage);}catch(e){return ['error'];}})();
              const session = (function(){try{return Object.keys(sessionStorage);}catch(e){return ['error'];}})();
              const hasCanvas = !!document.querySelectorAll('canvas').length;
              // post message para content script (vai ser capturado via window.postMessage e repassado)
              window.postMessage({ anti_rastreador_request: true }, '*');
              // envia para extension diretamente (funciona no contexto de página?), usamos dispatchCustom
            } catch(e){}
            true;
          })();
        `
      });
    }
  } catch (e) {
    console.warn("executeScript erro:", e);
  }

  // Ouvir mensagens vindas do content script (já devem chegar via runtime.onMessage)
  // Como fallback, pedimos manualmente cookies usando a API de cookies:
  try {
    const tab = (await browser.tabs.get(tabId));
    const host = new URL(tab.url).hostname;
    // pega todos cookies para esse host (inclui subdomínios). Filtra 1ª vs 3ª parte comparando domain vs host
    const cookies = await browser.cookies.getAll({});
    // Filtra cookies que se aplicam à aba (heurística: cookie domain contido no host OR host contained in cookie domain)
    const relevant = cookies.filter(c => {
      try {
        const d = c.domain.replace(/^\./, '');
        return host.endsWith(d) || d.endsWith(host);
      } catch(e){ return false; }
    });

    // separa 1ª vs 3ª parte (simples: se cookie.domain contains host => 1ª parte)
    let first = 0, third = 0;
    relevant.forEach(c => {
      const d = c.domain.replace(/^\./,'');
      if (host.endsWith(d)) first++; else third++;
    });

    // Detecção de canvas/indexedDB via mensagens curtas: tentamos extrair eventos postados no window -> content -> background
    // Como fallback: verificamos se existêm elementos canvas
    let canvasesCount = await browser.tabs.executeScript(tabId, { code: "document.querySelectorAll('canvas').length" }).catch(()=>[0]);
    canvasesCount = Array.isArray(canvasesCount) ? canvasesCount[0] : canvasesCount;

    // Detect indexedDB openings? Não direto aqui. Podemos verificar se indexedDB exists and has databases (not all browsers expose)
    let hasIndexedDB = await browser.tabs.executeScript(tabId, { code: "!!window.indexedDB" }).catch(()=>[false]);
    hasIndexedDB = Array.isArray(hasIndexedDB) ? hasIndexedDB[0] : hasIndexedDB;

    // Calcula pontuação (metodologia de exemplo)
    let score = 100;
    // penalidades
    score -= blocked.length * 10;      // cada bloqueio -10
    score -= third * 2;               // cada cookie 3ª parte -2
    score -= first * 0.5;             // cookies 1ª parte -0.5
    if (hasIndexedDB) score -= 5;
    if (canvasesCount > 0) score -= 10 * canvasesCount;

    if (score < 0) score = 0;

    // Popula storageInfo
    storageInfoDiv.innerHTML = `<strong>Host:</strong> ${host}<br>
      <strong>Cookies:</strong> total relevante ${relevant.length} (1ª: ${first}, 3ª: ${third})<br>
      <strong>Canvas elements:</strong> ${canvasesCount}<br>
      <strong>IndexedDB presente:</strong> ${hasIndexedDB ? 'Sim' : 'Não'}`;

    scoreDiv.textContent = `Pontuação: ${Math.round(score)}/100`;

  } catch (err) {
    console.error("Erro ao coletar cookies/storage:", err);
    storageInfoDiv.textContent = "Não foi possível coletar todos os dados (restrição de página).";
    scoreDiv.textContent = "Pontuação: N/A";
  }
}

document.getElementById('refreshBtn').addEventListener('click', refresh);
document.getElementById('clearBtn').addEventListener('click', async () => {
  const tabId = await getActiveTabId();
  await browser.runtime.sendMessage({ type: 'clearBlockedForTab', tabId });
  refresh();
});
document.getElementById('openOptions').addEventListener('click', () => {
  browser.runtime.openOptionsPage();
});

// Atualiza automaticamente ao abrir
refresh();
