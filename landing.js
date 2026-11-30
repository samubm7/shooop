'use strict';

const btnTheme = document.getElementById('btnTheme');
if (btnTheme) {
  btnTheme.onclick = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  };
}
