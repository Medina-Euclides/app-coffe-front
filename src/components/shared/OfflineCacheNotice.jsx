// Aviso mientras la app instalada se descarga para usarla sin internet. En el navegador
// sin instalar no aparece nunca (ver lib/pwaInstall.js).
import { useEffect, useState } from 'react';
import { CircleCheck, LoaderCircle } from 'lucide-react';
import { getOfflineCacheState, OFFLINE_CACHE_EVENT } from '#lib/pwaInstall';

const READY_VISIBLE_MS = 4000;

export default function OfflineCacheNotice() {
  // 'preparing' | 'done' (terminó en esta sesión) | null (nada que mostrar).
  const [aviso, setAviso] = useState(() =>
    getOfflineCacheState() === 'preparing' ? 'preparing' : null,
  );

  useEffect(() => {
    const onState = (event) => {
      const next = event.detail?.state;
      if (next === 'preparing') setAviso('preparing');
      else if (next === 'ready') setAviso((actual) => (actual === 'preparing' ? 'done' : null));
    };
    window.addEventListener(OFFLINE_CACHE_EVENT, onState);
    return () => window.removeEventListener(OFFLINE_CACHE_EVENT, onState);
  }, []);

  useEffect(() => {
    if (aviso !== 'done') return undefined;
    const timeout = setTimeout(() => setAviso(null), READY_VISIBLE_MS);
    return () => clearTimeout(timeout);
  }, [aviso]);

  if (!aviso) return null;

  const listo = aviso === 'done';
  const Icono = listo ? CircleCheck : LoaderCircle;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      <p
        aria-live="polite"
        className={`flex max-w-md items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${
          listo ? 'bg-leaf-soft text-leaf' : 'bg-warning-soft text-warning'
        }`}
        role="status"
      >
        <Icono
          aria-hidden="true"
          className={`mt-0.5 size-4 shrink-0 ${listo ? '' : 'animate-spin'}`}
        />
        <span>
          {listo
            ? 'Lista para usar sin internet.'
            : 'Descargando la app para usar sin internet… No apagues los datos ni el Wi-Fi todavía.'}
        </span>
      </p>
    </div>
  );
}
