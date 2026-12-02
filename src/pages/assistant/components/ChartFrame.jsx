// Marco común de los gráficos del asistente (barras y líneas): título, leyenda con
// el total de cada serie, el gráfico, el aviso y «Ver cifras» con la tabla completa.
import { useState } from 'react';
import ChartCard from '#components/shared/ChartCard';
import DetailDialog from '#components/shared/DetailDialog';
import { Button } from '#components/ui/button';
import { chartColumns, formatValue, seriesColor } from '../comparisonChart.js';
import DataTable, { SeriesDot } from './DataTable.jsx';

export default function ChartFrame({ chart, kindLabel, children }) {
  const [showValues, setShowValues] = useState(false);
  const { series, unit } = chart;
  const multiple = series.length > 1;
  const showTotals = chart.group !== 'total';

  return (
    <>
      <ChartCard
        badge={
          !multiple && showTotals && Number.isFinite(series[0].total)
            ? formatValue(series[0].total, unit)
            : undefined
        }
        contentClassName="space-y-4"
        description={chart.description}
        title={chart.title}
      >
        {multiple && (
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {series.map(({ key, label, total }, index) => (
              <li className="flex items-center gap-2 text-sm text-ink-soft" key={key}>
                <SeriesDot color={seriesColor(chart, index)} />
                <span>{label}</span>
                {showTotals && Number.isFinite(total) && (
                  <span className="font-semibold text-foreground">{formatValue(total, unit)}</span>
                )}
              </li>
            ))}
          </ul>
        )}

        <div aria-label={`${kindLabel}: ${chart.title}`} role="group">
          {children}
        </div>

        {chart.note && <p className="text-sm leading-5 text-muted-foreground">{chart.note}</p>}

        <Button
          className="h-11 w-full rounded-xl text-base"
          onClick={() => setShowValues(true)}
          type="button"
          variant="outline"
        >
          Ver cifras
        </Button>
      </ChartCard>

      <DetailDialog
        description={chart.description}
        onOpenChange={setShowValues}
        open={showValues}
        title={chart.title}
      >
        <DataTable caption={chart.title} columns={chartColumns(chart)} rows={chart.rows} />
        {chart.note && <p className="text-sm text-muted-foreground">{chart.note}</p>}
      </DetailDialog>
    </>
  );
}
