// Repassa a resposta do popup (hash/query) à janela principal via BroadcastChannel e fecha o popup.
// O bundle global `msalRedirectBridge` vem de @azure/msal-browser (copiado como asset no build).
if (window.msalRedirectBridge && typeof window.msalRedirectBridge.broadcastResponseToMainFrame === 'function') {
  window.msalRedirectBridge.broadcastResponseToMainFrame().catch(function () {
    window.close();
  });
}
