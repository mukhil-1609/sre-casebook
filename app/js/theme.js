// Runs before the page is drawn, so the chosen theme never flashes.
(function () {
  let saved = null;
  try { saved = localStorage.getItem("casebook-theme"); } catch (e) { /* storage is blocked */ }
  if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
})();
