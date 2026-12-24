// Pont vers l'app iPhone (Capacitor). Sur le site, ce fichier ne fait rien.
// Les extensions natives sont appelées par leur nom, sans outil de compilation.
(function () {
  var C = window.Capacitor;
  var native = !!(C && C.isNativePlatform && C.isNativePlatform());
  var N = { isNative: native, platform: native ? C.getPlatform() : "web" };
  window.GloupsNative = N;
  if (!native) return;

  function plugin(name) { return C.Plugins[name] || C.registerPlugin(name); }
  var Social = plugin("SocialLogin"), Haptics = plugin("Haptics"), StatusBar = plugin("StatusBar"), Splash = plugin("SplashScreen"), App = plugin("App");

  // Identifiants Google : client iOS (propre à l'app) et client web (celui du site, accepté par Supabase)
  N.GOOGLE_IOS_CLIENT_ID = "173413659711-tk3nlcj2t8g78av5l5gs9s6kemj5s0ca.apps.googleusercontent.com";
  N.GOOGLE_WEB_CLIENT_ID = "173413659711-9o3rmks12srae5plp79usag0d496e5kf.apps.googleusercontent.com";

  var ready = null;
  function googleOpts(mode) { return { iOSClientId: N.GOOGLE_IOS_CLIENT_ID, iOSServerClientId: N.GOOGLE_WEB_CLIENT_ID, mode: mode }; }
  function init() {
    if (!ready) {
      var opts = { apple: {} };
      if (N.GOOGLE_IOS_CLIENT_ID) opts.google = googleOpts("online");
      ready = Social.initialize(opts);
    }
    return ready;
  }
  // Widget d'écran d'accueil et Activité en direct (extension native GloupsWidget, dans le projet Xcode)
  var Widget = plugin("GloupsWidget"), lastWidget = "", lastTimer = "";
  N.widget = function (sum) {
    var timer = sum && sum.timer ? sum.timer : null;
    var w = sum ? Object.assign({}, sum, { timer: undefined, updatedAt: new Date().toISOString() }) : null;
    var key = JSON.stringify(w && Object.assign({}, w, { updatedAt: 0 }));
    if (key !== lastWidget) { lastWidget = key; Widget.update({ json: w ? JSON.stringify(w) : "" }).catch(function () {}); }
    var tk = timer ? timer.id + "|" + timer.startedAt + "|" + timer.title : "";
    if (tk !== lastTimer) {
      lastTimer = tk;
      if (timer) Widget.startTimer(timer).catch(function () {}); else Widget.stopTimer().catch(function () {});
    }
  };
  N.widgetAuth = function (a) { Widget.setAuth({ json: a ? JSON.stringify(a) : "" }).catch(function () {}); };
  N.widgetQueue = function () {
    return Widget.takeQueue().then(function (r) { try { return JSON.parse((r && r.json) || "[]"); } catch (e) { return []; } }, function () { return []; });
  };
  // Alarme du prochain repas : une vraie alarme de l'iPhone (AlarmKit, iOS 26), programmée par l'app
  var Alarm = plugin("GloupsAlarm");
  N.alarm = {
    supported: function () { return Alarm.status().then(function (r) { return !!(r && r.supported); }, function () { return false; }); },
    set: function (p) { return Alarm.set(p); },
    test: function (sound) { return Alarm.test({ sound: sound }); },
    settings: function () { return Alarm.openSettings(); },
    onOpen: function (fn) { Alarm.addListener("open", function (e) { fn((e && e.child) || null); }); }
  };
  N.hasGoogle = function () { return !!N.GOOGLE_IOS_CLIENT_ID; };

  function rnd() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); }
  async function sha256hex(t) {
    var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }
  function cancelled(e) { return /cancel|annul|1001|-5/i.test((e && (e.code || e.message)) || ""); }

  // Connexion native : le jeton d'identité est remis à Supabase, qui retrouve ou crée le même compte qu'en ligne.
  // provider : "apple" ou "google". Renvoie { error } comme supabase-js, ou { cancelled: true }.
  N.signIn = async function (sb, provider) {
    try {
      await init();
      var raw = rnd(), hashed = await sha256hex(raw);
      var options = provider === "apple" ? { scopes: ["email", "name"], nonce: hashed } : { scopes: ["email", "profile"], nonce: hashed };
      var res = await Social.login({ provider: provider, options: options });
      var r = res && res.result;
      if (!r || !r.idToken) return { error: new Error("Pas de jeton d'identité reçu.") };
      var out = await sb.auth.signInWithIdToken({ provider: provider, token: r.idToken, nonce: raw });
      // Apple ne donne le prénom qu'à la première connexion : on le garde s'il manque au profil.
      var given = provider === "apple" && r.profile && r.profile.givenName;
      if (!out.error && given) out.firstName = given;
      return out;
    } catch (e) {
      if (cancelled(e)) return { cancelled: true };
      var m = (e && (e.message || e.code)) || "";
      if (/AuthorizationError.*1000|error 1000/i.test(m)) return { error: new Error("Connexion Apple impossible. Vérifiez que vous êtes connecté à votre compte Apple dans Réglages, puis réessayez.") };
      if (/network|réseau|offline/i.test(m)) return { error: new Error("Pas de connexion. Réessayez dans un instant.") };
      return { error: new Error(provider === "apple" ? "La connexion avec Apple n'a pas abouti. Réessayez." : "La connexion avec Google n'a pas abouti. Réessayez.") };
    }
  };
  // Google Agenda : demande l'accès à l'agenda et renvoie un code à usage unique, que le serveur échange.
  // Le mode « offline » donne ce code ; on revient ensuite au mode « online », celui de la connexion au compte.
  // Renvoie { code }, { cancelled: true } ou { error }.
  if (N.platform === "ios") N.calendarCode = async function (scope) {
    try {
      await init();
      await Social.initialize({ google: googleOpts("offline") });
      var res = await Social.login({ provider: "google", options: { scopes: [scope] } });
      var code = res && res.result && res.result.serverAuthCode;
      return code ? { code: code } : { error: new Error("Google n'a pas donné l'accès à l'agenda. Réessayez.") };
    } catch (e) {
      if (cancelled(e)) return { cancelled: true };
      if (/network|réseau|internet/i.test((e && e.message) || "")) return { error: new Error("Pas de connexion. Réessayez dans un instant.") };
      return { error: new Error("La connexion à Google Agenda n'a pas abouti. Réessayez.") };
    } finally {
      try { await Social.initialize({ google: googleOpts("online") }); } catch (e) { ready = null; }
    }
  };
  N.signOut = function () { return init().then(function () { return Social.logout({ provider: "apple" }).catch(function () {}); }).catch(function () {}); };

  // Petit retour haptique sur les saisies (léger, jamais insistant)
  N.tap = function (kind) {
    try {
      if (kind === "success" || kind === "warning" || kind === "error") Haptics.notification({ type: kind.toUpperCase() });
      else Haptics.impact({ style: kind === "medium" ? "MEDIUM" : "LIGHT" });
    } catch (e) {}
  };

  // Liens gloups.info/?invite=CODE ouverts dans l'app
  App.addListener("appUrlOpen", function (ev) {
    try {
      var u = new URL(ev.url), inv = u.searchParams.get("invite");
      if (u.protocol === "gloups:" && (u.host === "saisie" || u.pathname.replace(/^\/+/, "") === "saisie")) {
        var q = u.searchParams.get("q");
        if (q === "couche" || q === "repas" || q === "sommeil") window.dispatchEvent(new CustomEvent("gloups:saisie", { detail: q }));
        return;
      }
      if (inv && /^[A-Za-z0-9-]{7,9}$/.test(inv)) {
        localStorage.setItem("gloups.invite", inv.toUpperCase());
        window.dispatchEvent(new CustomEvent("gloups:invite"));
      }
    } catch (e) {}
  });

  document.documentElement.classList.add("native");
  document.addEventListener("DOMContentLoaded", function () {
    // Barre d'état : texte clair sur le vert de l'accueil, foncé sur le crème du reste de l'app
    var last = null, OUV = window.GLOUPS_OUVERTURE;
    function bar() {
      var dark = !!(OUV && OUV.dark()) || !!document.querySelector("main.wl:not(.hello)");
      var style = dark ? "DARK" : "LIGHT";
      if (style !== last) { last = style; try { StatusBar.setStyle({ style: style }); } catch (e) {} }
    }
    bar();
    var app = document.getElementById("app");
    if (app) new MutationObserver(bar).observe(app, { childList: true });
    window.addEventListener("gloups:ouverture", bar);
    // Animation d'ouverture : sa première image est identique à l'écran de lancement, on retire celui-ci puis elle démarre
    setTimeout(function () {
      var go = function () { if (OUV) OUV.start(); };
      try { Promise.resolve(Splash.hide({ fadeOutDuration: 150 })).then(go, go); } catch (e) { go(); }
    }, OUV ? 80 : 300);
  });
})();
