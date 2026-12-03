// Descarga de la app para usarla sin internet (service worker de vite-plugin-pwa).
//
// Solo se descarga cuando la persona instala la app: en el navegador, mirando la web,
// no se baja nada que no pidió.
//  - App instalada (abierta desde el ícono): se registra el service worker.
//  - Navegador que ya tiene el service worker (instaló antes): se registra para recibir
//    actualizaciones, sin avisos.
//  - Navegador sin nada: no se registra; si instala la app ('appinstalled'), empieza ahí.
// Nunca se desregistra desde la pestaña: el service worker es el mismo de la app instalada.
import { registerSW } from 'virtual:pwa-register';

export const OFFLINE_CACHE_EVENT = 'cafesmart:offline-cache';

// 'idle' (no se descarga) | 'preparing' (descargando) | 'ready' (lista sin internet).
let state = 'idle';
let registered = false;

export const getOfflineCacheState = () => state;

function setState(next) {
  if (state === next) return;
  state = next;
  window.dispatchEvent(new CustomEvent(OFFLINE_CACHE_EVENT, { detail: { state } }));
}

export function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function register() {
  if (registered) return;
  registered = true;
  const updateSW = registerSW({
    onNeedRefresh() {
      if (window.confirm('Hay una nueva versión de CafeSmart. ¿Actualizar ahora?')) {
        void updateSW(true);
      }
    },
  });
}

// Registra el service worker y sigue la descarga para avisar cuándo termina.
export function startOfflineCache() {
  if (!('serviceWorker' in navigator)) return;
  register();
  if (state !== 'idle') return;
  // Si ya controla la página, la app ya estaba guardada: no hay nada que avisar.
  if (navigator.serviceWorker.controller) {
    setState('ready');
    return;
  }
  setState('preparing');
  void navigator.serviceWorker.ready.then(() => setState('ready'));
}

export async function initPwa() {
  if (!('serviceWorker' in navigator)) return;
  if (isStandalone()) {
    startOfflineCache();
    return;
  }
  window.addEventListener('appinstalled', () => startOfflineCache());
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) register();
}
