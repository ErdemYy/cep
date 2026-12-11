(function () {
  try {
    var pref = localStorage.getItem('cep.theme') || 'system';
    var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    if (localStorage.getItem('cep.hideAmounts') === '1') document.documentElement.dataset.private = '1';
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
