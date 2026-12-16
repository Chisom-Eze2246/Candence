/* Applies the Appearance choice from Settings before the page paints, so there is no flash of
   the wrong colors. Kept as a file (not inline) so the Content-Security-Policy can stay strict. */
(function () {
  try {
    var t = localStorage.getItem('candence-theme');
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    /* storage blocked: follow the device */
  }
})();
