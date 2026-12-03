// Barras comparativas bajo una respuesta del asistente: verticales para comparar
// periodos, horizontales para lotes, trabajadores y demás nombres largos.
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartContainer } from '#components/ui/chart';
import { formatAxis, seriesColor, TICK } from '../comparisonChart.js';
import ChartFrame from './ChartFrame.jsx';
import { NameTick, ValueTooltip } from './chartParts.jsx';

export default function ComparisonChart({ chart }) {
  const { series, rows, unit } = chart;
  const vertical = chart.group === 'total' || chart.group === 'mes';
  // Con muchas barras las cifras se encimarían: quedan al tocar y en «Ver cifras».
  const showLabels = vertical ? rows.length * series.length <= 6 : true;
  const config = Object.fromEntries(
    series.map(({ key, label }, index) => [key, { label, color: seriesColor(chart, index) }]),
  );
  // En horizontal el alto crece con las barras; en vertical, el ancho (con desplazamiento).
  const height = vertical ? 260 : rows.length * (series.length * 24 + 20) + 40;
  const minWidth = vertical ? rows.length * Math.max(series.length * 16 + 10, 34) + 64 : 0;

  const valueAxis = {
    axisLine: false,
    tick: TICK,
    tickCount: vertical ? 5 : 3,
    tickFormatter: (value) => formatAxis(value, unit),
    tickLine: false,
    tickMargin: 6,
    type: 'number',
  };
  const nameAxis = {
    axisLine: false,
    dataKey: 'label',
    interval: 0,
    tick: TICK,
    tickLine: false,
    tickMargin: 8,
    type: 'category',
  };

  return (
    <ChartFrame chart={chart} kindLabel="Gráfico de barras">
      <div className="overflow-x-auto">
        <div style={{ minWidth }}>
          <ChartContainer className="aspect-auto w-full text-sm" config={config} style={{ height }}>
            <BarChart
              accessibilityLayer
              barCategoryGap={showLabels && vertical ? '8%' : '20%'}
              barGap={2}
              data={rows}
              layout={vertical ? 'horizontal' : 'vertical'}
              margin={
                vertical
                  ? { top: 24, right: 8, left: 0, bottom: 0 }
                  : { top: 4, right: 64, left: 0, bottom: 0 }
              }
            >
              <CartesianGrid horizontal={vertical} stroke="var(--border)" vertical={!vertical} />
              {vertical ? <XAxis {...nameAxis} /> : <XAxis {...valueAxis} />}
              {vertical ? (
                <YAxis {...valueAxis} width={64} />
              ) : (
                <YAxis {...nameAxis} tick={NameTick} width={116} />
              )}
              <Tooltip content={<ValueTooltip config={config} unit={unit} />} cursor={{ fill: 'var(--muted)' }} />
              {series.map(({ key }) => (
                <Bar
                  dataKey={key}
                  fill={`var(--color-${key})`}
                  isAnimationActive={false}
                  key={key}
                  maxBarSize={vertical ? 56 : 22}
                  radius={vertical ? [4, 4, 0, 0] : [0, 4, 4, 0]}
                >
                  {showLabels && (
                    <LabelList
                      className="fill-foreground font-semibold"
                      dataKey={key}
                      formatter={(value) =>
                        value === null || value === undefined ? '' : formatAxis(value, unit)
                      }
                      position={vertical ? 'top' : 'right'}
                    />
                  )}
                </Bar>
              ))}
            </BarChart>
          </ChartContainer>
        </div>
      </div>
    </ChartFrame>
  );
}
