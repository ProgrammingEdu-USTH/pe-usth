(function () {
  'use strict';

  var ORIGIN = window.__PE_API_ORIGIN || '';
  var LS_ACCESS = 'pe_access';
  var LS_LEGACY_REFRESH = 'pe_refresh';

  function getAccess() { try { return localStorage.getItem(LS_ACCESS); } catch { return null; } }
  function getLegacyRefresh() { try { return localStorage.getItem(LS_LEGACY_REFRESH); } catch { return null; } }
  function dropLegacyRefresh() { try { localStorage.removeItem(LS_LEGACY_REFRESH); } catch (e) {} }
  var HAN_DU_PHONG_GIAY = 8 * 3600;
  function setSessionCookie(giay) {
    var n = (typeof giay === 'number' && isFinite(giay) && giay > 0)
      ? Math.floor(giay) : HAN_DU_PHONG_GIAY;
    try { document.cookie = 'pe_has_session=1; path=/; max-age=' + n + '; SameSite=Lax'; } catch (e) {}
  }
  function clearSessionCookie() {
    try { document.cookie = 'pe_has_session=; path=/; max-age=0; SameSite=Lax'; } catch (e) {}
  }
  function setTokens(access, hanGiay) {
    try {
      if (access) localStorage.setItem(LS_ACCESS, access);
    } catch (e) { }
    dropLegacyRefresh();
    if (access) setSessionCookie(hanGiay);
  }
  function clearTokens() {
    try { localStorage.removeItem(LS_ACCESS); } catch (e) {}
    dropLegacyRefresh();
    clearSessionCookie();
  }
  window.__PE_setTokens = setTokens;
  window.__PE_clearTokens = clearTokens;

  (function boPhienKhachCu() {
    var a = getAccess();
    if (!a) return;
    var that = false;
    try {
      var p = JSON.parse(atob(a.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      that = p.loai !== undefined
        ? p.loai === 'nguoi-dung'
        : typeof p.email === 'string' && !/@guest\.local$/.test(p.email);
    } catch { that = false; }
    if (!that) clearTokens();
  })();

  function callRefresh() {
    var legacy = getLegacyRefresh();
    return _origFetch(ORIGIN + '/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(legacy ? { refresh: legacy } : {}),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined,
    });
  }

  function maybeLoggedIn() {
    return !!(getAccess() || getLegacyRefresh() ||
      document.cookie.indexOf('pe_has_session=1') !== -1);
  }

  function lanLuot(viec) {
    var locks = typeof navigator !== 'undefined' && navigator.locks;
    return locks ? locks.request('pe-phien', viec) : viec();
  }
  function chuPhien(access) {
    try {
      var p = JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return p.sub == null ? null : String(p.sub);
    } catch { return null; }
  }
  function khacNguoi(a, b) {
    var x = chuPhien(a), y = chuPhien(b);
    return x !== null && y !== null && x !== y;
  }

  var _refreshing = null;
  function refreshAccess() {
    if (_refreshing) return _refreshing;
    if (!maybeLoggedIn()) return Promise.resolve(null);
    var truoc = getAccess();
    _refreshing = lanLuot(function () {
      if (getAccess() !== truoc) return Promise.resolve(getAccess());
      return callRefresh().then(function (r) {
        if (r.status !== 401) return r;
        return new Promise(function (ok) { setTimeout(ok, 400); }).then(callRefresh);
      }).then(function (r) {
        return (r.ok ? r.json() : Promise.resolve(null)).then(function (d) {
          if (getAccess() !== truoc || !maybeLoggedIn()) return getAccess();
          if (r.status === 401 || r.status === 403) { clearTokens(); return null; }
          if (!d || !d.access) return null;
          setTokens(d.access, d.refreshExpiresIn);
          return d.access;
        });
      });
    }).catch(function () { return null; });
    _refreshing.then(function () { _refreshing = null; },
                     function () { _refreshing = null; });
    return _refreshing;
  }
  window.__PE_refreshAccess = refreshAccess;

  window.__PE_errMsg = function (e) {
    if (e && typeof e === 'object') return e.message || JSON.stringify(e);
    return e;
  };

  function isBackendPath(url) {
    return typeof url === 'string' && (url.indexOf('/api/') === 0 || url.indexOf('/api') === 0 && (url === '/api' || url[4] === '/' || url[4] === '?')
      || url.indexOf('/auth/') === 0 || url.indexOf('/health') === 0);
  }

  var _origFetch = window.fetch.bind(window);

  function doFetch(url, opts, triedRefresh) {
    var finalUrl = url;
    var toBackend = false;
    if (isBackendPath(url)) {
      finalUrl = ORIGIN + url;
      toBackend = true;
    } else if (typeof url === 'string' && ORIGIN && url.indexOf(ORIGIN) === 0) {
      toBackend = true;
    }
    opts = opts || {};
    var dung = getAccess();
    if (toBackend) {
      var headers = new Headers(opts.headers || {});
      var access = getAccess();
      var isPublicAuth = url.indexOf('/auth/login') === 0 ||
                         url.indexOf('/auth/register') === 0 ||
                         url.indexOf('/auth/refresh') === 0;
      if (access && !isPublicAuth && !headers.has('Authorization')) {
        headers.set('Authorization', 'Bearer ' + access);
      }
      opts = Object.assign({}, opts, { headers: headers });
      if (url.indexOf('/auth/') === 0 || url.indexOf(ORIGIN + '/auth/') === 0) {
        opts.credentials = 'include';
      }
    }
    return _origFetch(finalUrl, opts).then(function (resp) {
      if (toBackend && resp.ok &&
          (url.indexOf('/auth/login') === 0 || url.indexOf('/auth/register') === 0)) {
        resp.clone().json().then(function (data) {
          if (data && data.access) setTokens(data.access, data.refreshExpiresIn);
        }).catch(function () {});
      }
      if (toBackend && resp.status === 401 && !triedRefresh &&
          url.indexOf('/auth/') !== 0) {
        return refreshAccess().then(function (access) {
          if (!access || khacNguoi(dung, access)) return resp;
          if (opts.headers && opts.headers.delete) opts.headers.delete('Authorization');
          return doFetch(url, opts, true);
        });
      }
      return resp;
    });
  }

  window.fetch = function (url, opts) { return doFetch(url, opts, false); };

  var _addEventListener = document.addEventListener.bind(document);
  document.addEventListener = function (type, handler, options) {
    if (type === 'DOMContentLoaded' && document.readyState !== 'loading') {
      setTimeout(function () { handler.call(document, new Event('DOMContentLoaded')); }, 0);
      return;
    }
    return _addEventListener(type, handler, options);
  };
})();
