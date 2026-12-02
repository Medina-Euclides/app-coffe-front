// Evolución mes a mes en líneas: una línea por año (o por medida), encimadas de
// enero a diciembre para ver qué mes rindió más y si un año fue mejor que otro.
// Los meses sin registros quedan como hueco, no como cero.
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartContainer } from '#components/ui/chart';
import { formatAxis, seriesColor, TICK } from '../comparisonChart.js';
import ChartFrame from './ChartFrame.jsx';
import { ValueTooltip } from './chartParts.jsx';

function lastIndex(rows, key) {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    if (rows[index][key] !== null && rows[index][key] !== undefined) return index;
  }
  return -1;
}

function bestIndex(rows, key) {
  let best = -1;
  rows.forEach((row, index) => {
    if (row[key] === null || row[key] === undefined) return;
    if (best === -1 || row[key] > rows[best][key]) best = index;
  });
  return best;
}

export default function LinesChart({ chart }) {
  const { series, rows, unit } = chart;
  const multiple = series.length > 1;
  const config = Object.fromEntries(
    series.map(({ key, label }, index) => [key, { label, color: seriesColor(chart, index) }]),
  );
  const marks = series.map(({ key }) => ({ best: bestIndex(rows, key), last: lastIndex(rows, key) }));

  // Punto de 8 px con un anillo del color de la tarjeta; el mes más alto, más grande
  // y con su cifra encima. Si dos series tienen el mejor mes igual, las cifras se apilan.
  const renderDot = (seriesIndex) =>
    function Dot({ cx, cy, index, value }) {
      if (value === null || value === undefined || !Number.isFinite(cy)) return null;
      const { best, last } = marks[seriesIndex];
      const color = seriesColor(chart, seriesIndex);
      const stacked = marks.slice(0, seriesIndex).filter((mark) => mark.best === best).length;
      return (
        <g key={`${seriesIndex}-${index}`}>
          <circle cx={cx} cy={cy} fill={color} r={index === best ? 6 : 4} stroke="var(--card)" strokeWidth={2} />
          {index === best && (
            <text
              className="fill-foreground font-semibold"
              fontSize={14}
              textAnchor="middle"
              x={cx}
              y={cy - 12 - stacked * 17}
            >
              {formatAxis(value, unit)}
            </text>
          )}
          {multiple && index === last && (
            <text fill="var(--muted-foreground)" fontSize={14} x={cx + 9} y={cy + 5}>
              {series[seriesIndex].label}
            </text>
          )}
        </g>
      );
    };

  return (
    <ChartFrame chart={chart} kindLabel="Gráfico de líneas">
      <ChartContainer className="aspect-auto h-[280px] w-full text-sm" config={config}>
        <LineChart
          accessibilityLayer
          data={rows}
          margin={{ top: 28 + (series.length - 1) * 17, right: multiple ? 56 : 16, left: 0, bottom: 0 }}
        >
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="label"
            interval="preserveStartEnd"
            minTickGap={6}
            tick={TICK}
            tickLine={false}
            tickMargin={8}
          />
          <YAxis
            axisLine={false}
            tick={TICK}
            tickCount={4}
            tickFormatter={(value) => formatAxis(value, unit)}
            tickLine={false}
            width={64}
          />
          <Tooltip content={<ValueTooltip config={config} unit={unit} />} cursor={{ stroke: 'var(--border-strong)' }} />
          {series.map(({ key }, index) => (
            <Line
              activeDot={{ r: 6, stroke: 'var(--card)', strokeWidth: 2 }}
              connectNulls={false}
              dataKey={key}
              dot={renderDot(index)}
              isAnimationActive={false}
              key={key}
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              type="monotone"
            />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartFrame>
  );
}
