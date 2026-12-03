// Lo visual de una respuesta: tabla, barras o líneas según lo que mandó el servidor.
// Recharts solo se descarga cuando hay un gráfico; si no se puede cargar, queda el
// texto de la respuesta y un aviso.
import { lazy, Suspense } from 'react';
import ChartCard from '#components/shared/ChartCard';
import DataTable from './DataTable.jsx';

function ChartUnavailable() {
  return (
    <p className="text-sm text-muted-foreground">No se pudo cargar el gráfico en este momento.</p>
  );
}

const fallback = () => ({ default: ChartUnavailable });
const ComparisonChart = lazy(() => import('./ComparisonChart.jsx').catch(fallback));
const LinesChart = lazy(() => import('./LinesChart.jsx').catch(fallback));

// Encabezado de la primera columna según cómo se agrupó.
const FIRST_COLUMN = {
  total: 'Periodo',
  mes: 'Mes',
  finca: 'Finca',
  lote: 'Lote',
  trabajador: 'Trabajador',
  tipo_cafe: 'Tipo de café',
  categoria: 'Categoría',
  actividad: 'Labor',
};

export default function VisualBlock({ visual }) {
  if (visual.kind === 'tabla') {
    return (
      <ChartCard contentClassName="space-y-3" description={visual.description} title={visual.title}>
        <DataTable
          caption={visual.title}
          columns={visual.columns}
          firstLabel={FIRST_COLUMN[visual.group] ?? ''}
          rows={visual.rows}
        />
        {visual.note && <p className="text-sm leading-5 text-muted-foreground">{visual.note}</p>}
      </ChartCard>
    );
  }
  const Chart = visual.kind === 'lineas' ? LinesChart : ComparisonChart;
  return (
    // Alto reservado para que la conversación no salte al cargar.
    <Suspense fallback={<div className="h-[440px] rounded-2xl border border-border bg-card" />}>
      <Chart chart={visual} />
    </Suspense>
  );
}
