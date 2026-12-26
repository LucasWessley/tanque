/* Carregado no <head>, antes do CSS, para a tela não piscar no tema errado. */
const Tema = (() => {
  const KEY = 'tanque.tema', dark = matchMedia('(prefers-color-scheme: dark)');
  const get = () => { const t = localStorage.getItem(KEY); return t === 'claro' || t === 'escuro' ? t : 'auto'; };
  function apply() {
    const t = get(), d = t === 'escuro' || (t === 'auto' && dark.matches);
    document.documentElement.dataset.theme = d ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = d ? '#0d1413' : '#edf1f0';
  }
  dark.addEventListener('change', apply);
  document.addEventListener('visibilitychange', apply);
  apply();
  return { get, set(t) { localStorage.setItem(KEY, t); apply(); } };
})();
