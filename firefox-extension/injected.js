// injected.js
// Este script roda no contexto da página (não no contexto do content script).
// Objetivo: interceptar chamadas que possam indicar fingerprinting / indexedDB usage.

(function() {
  try {
    // Detecta uso de canvas por sobrescrever toDataURL e getImageData
    (function() {
      const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function() {
        try {
          window.dispatchEvent(new CustomEvent('anti_rastreador_canvas', { detail: { type: 'toDataURL', href: location.href } }));
        } catch(e){}
        return originalToDataURL.apply(this, arguments);
      };

      const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData = function() {
        try {
          window.dispatchEvent(new CustomEvent('anti_rastreador_canvas', { detail: { type: 'getImageData', href: location.href } }));
        } catch(e){}
        return originalGetImageData.apply(this, arguments);
      };
    })();

    // Detecta uso de indexedDB
    (function() {
      if (window.indexedDB) {
        const originalOpen = indexedDB.open;
        indexedDB.open = function(name, version) {
          try {
            window.dispatchEvent(new CustomEvent('anti_rastreador_indexeddb', { detail: { name: name, version: version, href: location.href } }));
          } catch(e){}
          return originalOpen.apply(this, arguments);
        };
      }
    })();

    // Detecta possíveis sincronizações de cookies via criação de iframes apontando para tracking domains (heurística)
    (function(){
      const originalCreateElement = Document.prototype.createElement;
      Document.prototype.createElement = function() {
        try {
          const el = originalCreateElement.apply(this, arguments);
          // sempre que um iframe for criado, avisamos (poderá indicar sync)
          if (arguments[0] && typeof arguments[0] === 'string' && arguments[0].toLowerCase() === 'iframe') {
            window.dispatchEvent(new CustomEvent('anti_rastreador_iframe_created', { detail: { href: location.href } }));
          }
          return el;
        } catch(e) {
          return originalCreateElement.apply(this, arguments);
        }
      };
    })();

    // Escuta eventos e repassa ao content script (via window.postMessage)
    window.addEventListener('anti_rastreador_canvas', function(evt) {
      window.postMessage({ anti_rastreador: true, kind: 'canvas', detail: evt.detail }, '*');
    });

    window.addEventListener('anti_rastreador_indexeddb', function(evt) {
      window.postMessage({ anti_rastreador: true, kind: 'indexeddb', detail: evt.detail }, '*');
    });

    window.addEventListener('anti_rastreador_iframe_created', function(evt) {
      window.postMessage({ anti_rastreador: true, kind: 'iframe', detail: evt.detail }, '*');
    });

  } catch(e) {
    console.error("injected.js error:", e);
  }
})();
