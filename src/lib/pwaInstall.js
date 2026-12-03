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
// Porcentaje descargado (0-100), o null si no se puede saber (barra indeterminada).
let progress = null;
let registered = false;
const PROGRESS_POLL_MS = 400;

export const getOfflineCacheState = () => state;
export const getOfflineCacheProgress = () => progress;

function emit() {
  window.dispatchEvent(new CustomEvent(OFFLINE_CACHE_EVENT, { detail: { state, progress } }));
}

function setState(next) {
  if (state === next) return;
  state = next;
  emit();
}

function setProgress(next) {
  if (progress === next) return;
  progress = next;
  emit();
}

// Total de archivos a guardar: la lista `precacheAndRoute([{url:"…"}, …])` del sw.js publicado.
async function countPrecacheEntries() {
  try {
    const response = await fetch('/sw.js', { cache: 'no-store' });
    const text = await response.text();
    return (text.match(/url:"/g) || []).length;
  } catch {
    return 0;
  }
}

// Archivos ya guardados por Workbox en su caché de instalación.
async function countCachedEntries() {
  const name = (await caches.keys()).find((key) => key.startsWith('workbox-precache'));
  if (!name) return 0;
  return (await (await caches.open(name)).keys()).length;
}

// Sigue la descarga revisando la caché hasta que el service worker queda activo.
async function trackProgress() {
  const total = await countPrecacheEntries();
  if (!total || !window.caches || state !== 'preparing') return;
  setProgress(0);
  const timer = setInterval(async () => {
    if (state !== 'preparing') {
      clearInterval(timer);
      return;
    }
    try {
      const done = await countCachedEntries();
      setProgress(Math.min(99, Math.round((done / total) * 100)));
    } catch {
      // Caché no disponible: se deja el último valor.
    }
  }, PROGRESS_POLL_MS);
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
  // Pide que el celular no borre los datos de la app (cuentas, registros sin enviar)
  // cuando se quede sin espacio. En la app instalada Chrome lo concede casi siempre.
  void navigator.storage?.persist?.().catch(() => {});
  if (state !== 'idle') return;
  // Si ya controla la página, la app ya estaba guardada: no hay nada que avisar.
  if (navigator.serviceWorker.controller) {
    setState('ready');
    return;
  }
  setState('preparing');
  void trackProgress();
  void navigator.serviceWorker.ready.then(() => {
    progress = 100;
    setState('ready');
  });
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
