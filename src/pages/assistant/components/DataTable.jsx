// Tabla de cifras del asistente: filas y columnas con la primera columna fija.
// Si no cabe en el celular se desliza de lado. Las columnas con `unit` se formatean
// (arrobas, kilos, plata); sin `unit` se muestra el texto tal cual.
import { useEffect, useRef, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#components/ui/table';
import { formatValue } from '../comparisonChart.js';

export function SeriesDot({ color }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3 shrink-0 rounded-[3px]"
      style={{ backgroundColor: color }}
    />
  );
}

export default function DataTable({ columns, rows, firstLabel = '', caption }) {
  const wrapperRef = useRef(null);
  const [overflows, setOverflows] = useState(false);

  // El aviso «Desliza» solo aparece cuando de verdad hay más a la derecha.
  useEffect(() => {
    const container = wrapperRef.current?.querySelector('[data-slot="table-container"]');
    if (!container) return undefined;
    const check = () => setOverflows(container.scrollWidth > container.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(container);
    return () => observer.disconnect();
  }, [columns, rows]);

  return (
    <div className="space-y-2" ref={wrapperRef}>
      <Table className="text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <TableHeader>
          <TableRow className="border-border bg-muted hover:bg-muted">
            <TableHead className="sticky left-0 z-10 bg-muted py-2.5 text-sm font-semibold text-ink-soft">
              {firstLabel}
            </TableHead>
            {columns.map(({ key, label, color }) => (
              <TableHead
                className="py-2.5 text-right text-sm font-semibold text-ink-soft"
                key={key}
              >
                <span className="inline-flex items-center gap-1.5">
                  {color && <SeriesDot color={color} />}
                  {label}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow className="border-border/70 hover:bg-transparent" key={index}>
              <TableHead
                className="sticky left-0 z-10 max-w-40 bg-card py-3 text-sm font-semibold whitespace-normal text-foreground"
                scope="row"
              >
                {row.label}
              </TableHead>
              {columns.map(({ key, unit }) => {
                const value = row[key];
                const empty = value === null || value === undefined || value === '';
                return (
                  <TableCell
                    className={`py-3 text-right text-sm tabular-nums ${
                      empty ? 'text-muted-foreground' : 'font-semibold text-foreground'
                    }`}
                    key={key}
                  >
                    {unit ? formatValue(value ?? null, unit) : empty ? '—' : value}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {overflows && (
        <p aria-hidden="true" className="text-right text-sm text-muted-foreground">
          Desliza para ver más →
        </p>
      )}
    </div>
  );
}
