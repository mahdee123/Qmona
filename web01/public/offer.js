// Home page offer pop-up: opens shortly after the page loads, once per browser session.
(() => {
  const pop = document.getElementById("offer-pop");
  if (!pop) return;
  try { if (sessionStorage.getItem("qm_offer")) return; } catch { /* storage blocked: show it anyway */ }
  const card = pop.querySelector(".offer-card");
  let opener = null;
  const close = () => {
    pop.classList.remove("open");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => { pop.hidden = true; opener?.focus?.(); }, 300);
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  const open = () => {
    opener = document.activeElement;
    pop.hidden = false;
    requestAnimationFrame(() => { pop.classList.add("open"); card.focus(); });
    document.addEventListener("keydown", onKey);
    try { sessionStorage.setItem("qm_offer", "1"); } catch { /* ignore */ }
  };
  pop.addEventListener("click", (e) => { if (e.target === pop || e.target.closest(".offer-x, .offer-later")) close(); });
  setTimeout(open, 1500);
})();
