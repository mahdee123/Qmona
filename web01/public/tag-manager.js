// Google Tag Manager. Google cookies stay off unless the visitor accepts in the cookie banner (see track.js).
(() => {
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  const state = () => {
    let choice = null;
    try { choice = localStorage.getItem("qm_consent"); } catch { /* private mode: treated as not accepted */ }
    const signal = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
    const value = !signal && choice === "granted" ? "granted" : "denied";
    return { ad_storage: value, ad_user_data: value, ad_personalization: value, analytics_storage: value };
  };
  gtag("consent", "default", state()); // must come before the container loads
  gtag("js", new Date());
  // Apply a banner choice at once, after track.js has saved it.
  addEventListener("click", (e) => {
    if (e.target.closest?.(".consent button")) setTimeout(() => gtag("consent", "update", state()));
  }, true);
  dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-N4PJFX3C";
  document.head.append(script);
})();
