/*
 * Watchdog de bootstrap (v1). ES5 puro, arquivo externo (a CSP do nginx não permite script inline).
 * Se o main-*.js (ou um import estático dele) falhar antes de qualquer código do app rodar, o splash ficaria
 * para sempre. Aqui: 1) tenta um reload único com cache-bust (o 404 pode estar guardado no navegador);
 * 2) se já tentou, ou se travar por tempo demais, mostra o painel de falha (classe kcm-boot-loader--failed).
 * Mantenha a versão no nome: o nginx serve todo .js como immutable por 1 ano.
 */
(function (root) {
  'use strict';

  var RETRY_PARAM = 'kcm_boot_retry';
  var FAILED_CLASS = 'kcm-boot-loader--failed';
  var LOADER_SELECTOR = '.kcm-boot-loader';
  var STUCK_TIMEOUT_MS = 20000;
  var FETCH_FALLBACK_MS = 3000;

  function getLoader(doc) {
    try {
      return doc.querySelector(LOADER_SELECTOR);
    } catch (e) {
      return null;
    }
  }

  function markFailed(doc) {
    try {
      var loader = getLoader(doc);
      if (loader) {
        loader.classList.add(FAILED_CLASS);
      }
    } catch (e) {
      // nunca lança
    }
  }

  function hasRetryParam(href) {
    var hashIndex = href.indexOf('#');
    var beforeHash = hashIndex === -1 ? href : href.slice(0, hashIndex);
    var queryIndex = beforeHash.indexOf('?');
    if (queryIndex === -1) {
      return false;
    }
    var pairs = beforeHash.slice(queryIndex + 1).split('&');
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i].split('=')[0] === RETRY_PARAM) {
        return true;
      }
    }
    return false;
  }

  function buildRetryUrl(href, stamp) {
    var hashIndex = href.indexOf('#');
    var hash = hashIndex === -1 ? '' : href.slice(hashIndex);
    var beforeHash = hashIndex === -1 ? href : href.slice(0, hashIndex);
    var separator = beforeHash.indexOf('?') === -1 ? '?' : '&';
    return beforeHash + separator + RETRY_PARAM + '=' + stamp + hash;
  }

  function isBootScript(target, win) {
    if (!target || String(target.tagName).toUpperCase() !== 'SCRIPT') {
      return false;
    }
    if (target.type === 'module') {
      return true;
    }
    var src = String(target.src || '');
    var origin = win.location && win.location.origin ? String(win.location.origin) : '';
    var sameOrigin = src.charAt(0) === '/' || (origin !== '' && src.indexOf(origin + '/') === 0);
    return sameOrigin && /\.js(\?[^#]*)?(#.*)?$/.test(src);
  }

  function install(win, doc, options) {
    var opts = options || {};
    var stuckMs = typeof opts.stuckTimeoutMs === 'number' ? opts.stuckTimeoutMs : STUCK_TIMEOUT_MS;
    var fallbackMs =
      typeof opts.fetchFallbackMs === 'number' ? opts.fetchFallbackMs : FETCH_FALLBACK_MS;
    var retried = false;

    function retryOnce(script) {
      var done = false;
      function reloadWithMarker() {
        if (done) {
          return;
        }
        done = true;
        try {
          win.location.replace(buildRetryUrl(String(win.location.href), Date.now()));
        } catch (e) {
          markFailed(doc);
        }
      }
      try {
        win.setTimeout(reloadWithMarker, fallbackMs);
        if (typeof win.fetch === 'function') {
          // cache: 'reload' sobrescreve o 404 guardado pelo navegador para esta URL.
          var request = win.fetch(script.src, { cache: 'reload' });
          if (request && typeof request.then === 'function') {
            request.then(reloadWithMarker, reloadWithMarker);
          }
        } else {
          reloadWithMarker();
        }
      } catch (e) {
        reloadWithMarker();
      }
    }

    function onError(event) {
      try {
        var target = event && event.target;
        if (target === win || !isBootScript(target, win) || !getLoader(doc)) {
          return;
        }
        if (hasRetryParam(String(win.location.href))) {
          markFailed(doc);
          return;
        }
        if (retried) {
          return;
        }
        retried = true;
        retryOnce(target);
      } catch (e) {
        // nunca lança
      }
    }

    try {
      win.addEventListener('error', onError, true);
      win.setTimeout(function () {
        // Travamento: só mostra o painel; nunca recarrega por tempo.
        if (getLoader(doc)) {
          markFailed(doc);
        }
      }, stuckMs);
    } catch (e) {
      // nunca lança
    }
  }

  var api = {
    install: install,
    RETRY_PARAM: RETRY_PARAM,
    FAILED_CLASS: FAILED_CLASS,
    STUCK_TIMEOUT_MS: STUCK_TIMEOUT_MS,
    FETCH_FALLBACK_MS: FETCH_FALLBACK_MS,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else if (root && root.document) {
    install(root, root.document);
  }
})(typeof window !== 'undefined' ? window : undefined);
