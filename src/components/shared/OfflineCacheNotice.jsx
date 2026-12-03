// Aviso con barra de progreso mientras la app instalada se descarga para usarla sin
// internet. En el navegador sin instalar no aparece nunca (ver lib/pwaInstall.js).
import { useEffect, useState } from 'react';
import { CircleCheck, CloudDownload } from 'lucide-react';
import { Progress } from '#components/ui/progress';
import {
  getOfflineCacheProgress,
  getOfflineCacheState,
  OFFLINE_CACHE_EVENT,
} from '#lib/pwaInstall';
import { cn } from '#lib/utils';

const READY_VISIBLE_MS = 3000;

export default function OfflineCacheNotice() {
  // 'preparing' | 'done' (terminó en esta sesión) | null (nada que mostrar).
  const [aviso, setAviso] = useState(() =>
    getOfflineCacheState() === 'preparing' ? 'preparing' : null,
  );
  const [progress, setProgress] = useState(getOfflineCacheProgress);

  useEffect(() => {
    const onState = (event) => {
      const { state: next, progress: value } = event.detail || {};
      setProgress(value ?? null);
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
  const Icono = listo ? CircleCheck : CloudDownload;
  const valor = listo ? 100 : progress;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      <div
        aria-live="polite"
        className="flex w-full max-w-xs items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-lg"
        role="status"
      >
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            listo ? 'bg-leaf-soft text-leaf' : 'bg-secondary text-primary',
          )}
        >
          <Icono aria-hidden="true" className={cn('size-5', !listo && 'animate-pulse')} />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {listo ? 'Listo para usar sin internet' : 'Preparando modo sin internet'}
            </p>
            {!listo && valor !== null && (
              <span className="text-sm text-muted-foreground tabular-nums">{valor} %</span>
            )}
          </div>
          <Progress
            aria-label="Descarga para usar sin internet"
            className={cn(
              '[&_[data-slot=progress-track]]:h-2',
              listo && '[&_[data-slot=progress-indicator]]:bg-leaf',
            )}
            value={valor}
          />
          {!listo && <p className="text-xs text-muted-foreground">No apagues los datos</p>}
        </div>
      </div>
    </div>
  );
}
