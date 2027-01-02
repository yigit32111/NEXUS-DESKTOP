// Only the official top-level site gets the desktop treatment. Keep the
// presentation separate from the web app's credentials and authentication.
(() => {
  if (window !== window.top || location.origin !== "https://nexus-ifn5.onrender.com") return;

  // Skip the site's optional full-screen video. Animate the form itself instead.
  try { sessionStorage.setItem("nexus:intro:seen", "1"); } catch { /* Storage may be disabled. */ }
  if (location.pathname !== "/login" || !("adoptedStyleSheets" in document)) return;
  const style = new CSSStyleSheet();
  style.replaceSync(`
    main.auth-shell.nexus-auth-redesign {
      box-sizing: border-box;
      height: 100dvh;
      min-height: 0;
      align-items: safe center;
      overflow: hidden auto;
      padding-block: clamp(16px, 3vh, 40px);
      background: radial-gradient(ellipse 48% 59% at 28% 43%, #241d0a70, transparent), #090909;
      scrollbar-width: thin;
    }
    main.auth-shell.nexus-auth-redesign .auth-card {
      margin: auto;
      border-radius: 26px;
      padding: clamp(24px, 4vh, 38px) clamp(24px, 3vw, 42px);
      background: linear-gradient(145deg, #191919, #0f0f0f 82%);
      box-shadow: inset 0 1px #fff1, 0 25px 75px #0006;
    }
    main.auth-shell .auth-card > .nexus-language-switch { float: right; }
    main.auth-shell .auth-brand { margin-block: 0 26px; }
    main.auth-shell .auth-showcase p { text-wrap: balance; }
    main.auth-shell .auth-heading { clear: both; }
    main.auth-shell .auth-brand h1 { font-size: 19px; }
    main.auth-shell .auth-heading p, main.auth-shell .auth-switch { font-size: 14px; }
    main.auth-shell .auth-form label, main.auth-shell .auth-footer { font-size: 11px; letter-spacing: .08em; }
    main.auth-shell .auth-forgot, main.auth-shell .auth-message { font-size: 13px; }
    main.auth-shell .auth-form .auth-input { border-radius: 14px; height: 52px; }
    main.auth-shell .auth-input:focus-within { box-shadow: 0 0 0 3px #ffd50019; }
    main.auth-shell .auth-submit { height: 51px; border-radius: 14px; }
    main.auth-shell .auth-ribbon { margin: 38px 0 48px; }
    main.auth-shell .auth-ribbon .nexus-hero-mark img {
      width: 108px; height: 108px; filter: drop-shadow(0 0 34px #ffce0026);
    }
    main.auth-shell .auth-ribbon::before, main.auth-shell .auth-ribbon::after {
      content: "";
      position: absolute;
      z-index: -1;
      pointer-events: none;
      inset: 50% auto auto 50%;
      translate: -50% -50%;
      width: 160px; height: 160px;
      border-radius: 50%;
      border: 1px solid #ffdd492b;
      background: radial-gradient(circle at 50% 2px, #ffe885 1.8px, #ffdc4230 3px, transparent 7px);
    }
    main.auth-shell .auth-ribbon::after {
      width: 194px; height: 194px;
      border-color: #ffdd4915; rotate: 130deg;
    }
    @media (max-height: 740px) {
      main.auth-shell.nexus-auth-redesign .auth-card { padding-block: 20px; }
      main.auth-shell .auth-brand, main.auth-shell .auth-heading { margin-block: 0 12px; }
      main.auth-shell .auth-switch, main.auth-shell .auth-footer, main.auth-shell .auth-home-link { margin-top: 12px; }
      main.auth-shell .auth-form { gap: 7px; }
      main.auth-shell .auth-submit { margin-top: 6px; }
    }
    @media (max-height: 620px) {
      main.auth-shell.nexus-auth-redesign { padding-block: 10px; }
      main.auth-shell .auth-form .auth-input, main.auth-shell .auth-form .auth-submit { height: 44px; }
      main.auth-shell .auth-form { gap: 5px; }
      main.auth-shell .auth-form label { margin-top: 4px; }
      main.auth-shell .auth-switch, main.auth-shell .auth-footer, main.auth-shell .auth-home-link { margin-top: 9px; }
    }
    @media (prefers-reduced-motion: no-preference) {
      main.auth-shell:not([data-motion="reduced"] *) .auth-card {
        animation: nx-entry 420ms cubic-bezier(.2,.8,.2,1) both;
      }
      main.auth-shell:not([data-motion="reduced"] *) .auth-showcase h2,
      main.auth-shell:not([data-motion="reduced"] *) .auth-showcase p,
      main.auth-shell:not([data-motion="reduced"] *) .auth-showcase-links {
        animation: nx-entry 520ms 90ms cubic-bezier(.2,.8,.2,1) both;
      }
      main.auth-shell:not([data-motion="reduced"] *) .auth-ribbon::before {
        animation: nx-orbit 12s linear infinite;
      }
      main.auth-shell:not([data-motion="reduced"] *) .auth-ribbon::after {
        animation: nx-orbit 21s linear infinite reverse;
      }
      main.auth-shell .auth-submit svg { transition: translate 180ms ease; }
      main.auth-shell .auth-submit:hover svg { translate: 4px; }
    }
    @keyframes nx-entry { from { opacity: 0; translate: 0 14px; } to { opacity: 1; translate: 0 0; } }
    @keyframes nx-orbit { to { transform: rotate(1turn); } }
  `);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, style];
})();
