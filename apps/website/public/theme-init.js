document.documentElement.classList.add('has-js');
try {
  const saved = localStorage.getItem('opennews-theme');
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.dataset.theme = saved;
  } else {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }
} catch {
  // Even without storage or matchMedia the page gets a defined theme.
  document.documentElement.dataset.theme = 'light';
}