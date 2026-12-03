// Piezas compartidas por las barras y las líneas del asistente.
import { ChartTooltipContent } from '#components/ui/chart';
import { formatValue } from '../comparisonChart.js';
import { SeriesDot } from './DataTable.jsx';

// Nombre en máximo dos líneas. Recharts mide con otra fuente y recorta los nombres
// largos, así que aquí se parten por cantidad de letras.
const LINE_LENGTH = 13;

export function NameTick({ x, y, payload }) {
  const lines = [''];
  for (const word of String(payload.value).split(/\s+/)) {
    const last = lines[lines.length - 1];
    const joined = last ? `${last} ${word}` : word;
    if (joined.length <= LINE_LENGTH || !last) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  const shown = lines.slice(0, 2).map((line, index) => {
    const cut = line.length > LINE_LENGTH || (index === 1 && lines.length > 2);
    return cut ? `${line.slice(0, LINE_LENGTH - 1)}…` : line;
  });
  return (
    <text fill="var(--muted-foreground)" fontSize={14} textAnchor="end" x={x} y={y}>
      <title>{payload.value}</title>
      {shown.map((line, index) => (
        <tspan dy={index ? 17 : shown.length > 1 ? -4 : 5} key={index} x={x}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

// Cifra exacta al tocar una barra o un punto; con varias series, cada una con su nombre.
export function ValueTooltip({ config, unit, ...props }) {
  const multiple = Object.keys(config).length > 1;
  return (
    <ChartTooltipContent
      {...props}
      className="text-sm"
      formatter={(value, name, item) => (
        <span className="flex max-w-40 flex-wrap items-center gap-x-2">
          <SeriesDot color={item.color} />
          {multiple && <span className="text-muted-foreground">{config[name]?.label ?? name}</span>}
          <span className="font-semibold text-foreground">{formatValue(value, unit, { long: true })}</span>
        </span>
      )}
      labelFormatter={(_label, payload) => payload?.[0]?.payload?.label}
    />
  );
}
