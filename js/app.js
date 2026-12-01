// Application entry point for Good African PWA
import { renderApp, bindGlobalEvents } from './ui.js';
import { syncData } from './sync.js';

function runSync() {
  return syncData(renderApp);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

bindGlobalEvents();
window.addEventListener('online', runSync);
window.setInterval(runSync, 30000);

renderApp();
runSync();

const splash = document.querySelector('#splash');
window.setTimeout(() => {
  if (splash) splash.classList.add('hide');
}, 1600);

window.setTimeout(() => {
  if (splash) splash.remove();
  document.documentElement.classList.remove('boot');
}, 2000);