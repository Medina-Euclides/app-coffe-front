// Partes de una respuesta del asistente: cifra principal, gráfico o tabla con lo que
// muestra, palabra explicada, idea para decidir y preguntas para seguir. Todo llega del servidor; si
// una parte viene con otra forma se omite y la respuesta se muestra igual.
import { formatoArrobas, formatoKilos, formatoNumero, formatoPlata } from '#lib/formatters';

const MAX_SERIES = 4;
const MAX_COLUMNS = 4;
const MAX_FOLLOW_UPS = 3;
const UNITS = ['kg', 'arroba', 'cop', 'cop_arroba'];
const isNumberOrNull = (value) => value === null || Number.isFinite(value);
const isText = (value) => typeof value === 'string' && value.trim() !== '';

function hasValidRows(rows, keys) {
  return rows.every(
    (row) => typeof row?.label === 'string' && keys.every((key) => isNumberOrNull(row[key])),
  );
}

function isValidChart(chart) {
  return (
    UNITS.includes(chart.unit) &&
    Array.isArray(chart.series) &&
    chart.series.length > 0 &&
    chart.series.length <= MAX_SERIES &&
    // La clave termina en una variable CSS: solo se acepta s0, s1…
    chart.series.every(({ key, label } = {}) => /^s\d$/.test(key) && typeof label === 'string') &&
    hasValidRows(chart.rows, chart.series.map(({ key }) => key))
  );
}

function isValidTable(table) {
  return (
    Array.isArray(table.columns) &&
    table.columns.length > 0 &&
    table.columns.length <= MAX_COLUMNS &&
    table.columns.every(
      ({ key, label, unit } = {}) =>
        /^c\d$/.test(key) && typeof label === 'string' && UNITS.includes(unit),
    ) &&
    hasValidRows(table.rows, table.columns.map(({ key }) => key))
  );
}

// Las respuestas de antes no traían `kind`: eran barras.
export function readVisual(visual) {
  if (!visual || typeof visual.title !== 'string') return null;
  if (!Array.isArray(visual.rows) || visual.rows.length === 0) return null;
  const kind = visual.kind ?? 'barras';
  if (kind === 'tabla') return isValidTable(visual) ? visual : null;
  if (kind !== 'barras' && kind !== 'lineas') return null;
  return isValidChart(visual) ? { ...visual, kind } : null;
}

export function readAnswerParts(response) {
  const { headline, concept } = response ?? {};
  return {
    chart: readVisual(response?.chart),
    chartSuggestion: readVisual(response?.chart_suggestion),
    headline: isText(headline?.value)
      ? { value: headline.value, label: isText(headline.label) ? headline.label : '' }
      : null,
    concept:
      isText(concept?.id) && isText(concept?.word) && isText(concept?.meaning)
        ? {
            id: concept.id,
            word: concept.word,
            meaning: concept.meaning,
            example: isText(concept.example) ? concept.example : '',
          }
        : null,
    reading: isText(response?.reading) ? response.reading : '',
    decision: isText(response?.decision) ? response.decision : '',
    followUps: Array.isArray(response?.follow_ups)
      ? response.follow_ups
          .filter((item) => isText(item?.label) && isText(item?.question))
          .slice(0, MAX_FOLLOW_UPS)
          .map(({ label, question }) => ({ label, question }))
      : [],
  };
}

// `null` es «nadie registró nada», distinto de un cero registrado.
export function formatValue(value, unit, { long = false } = {}) {
  if (value === null || value === undefined) return 'Sin registros';
  if (unit === 'kg') return `${formatoKilos(value, 1)} kg`;
  if (unit === 'arroba') return formatoArrobas(value, { conKilos: long });
  if (unit === 'cop_arroba' && long) return `${formatoPlata(value)} la arroba`;
  if (unit === 'cop' || unit === 'cop_arroba') return formatoPlata(value);
  return formatoNumero(value);
}

// Ejes y cifras sobre el gráfico: cortas, sin «M» ni «k».
export function formatAxis(value, unit) {
  if (unit === 'cop' || unit === 'cop_arroba') return formatoPlata(value, { compacto: true });
  return formatoNumero(value, value !== 0 && Math.abs(value) < 10 ? 1 : 0);
}

// Texto de los ejes: 14 px y tinta suave, en barras y líneas.
export const TICK = { fill: 'var(--muted-foreground)', fontSize: 14 };

// Una sola serie lleva el color de su tema; varias, la paleta de comparación en
// orden fijo (index.css), que se distingue también con daltonismo.
const themeColors = {
  kilos_recolectados: 'var(--cereza)',
  ingresos_ventas: 'var(--leaf)',
  kilos_vendidos: 'var(--leaf)',
  precio_promedio: 'var(--leaf)',
  egresos: 'var(--destructive)',
};

export function seriesColor(chart, index) {
  if (chart.series.length === 1) return themeColors[chart.measure] || 'var(--primary)';
  return `var(--compare-${index + 1})`;
}

// Columnas de «Ver cifras» de un gráfico: una por serie, con su color.
export function chartColumns(chart) {
  return chart.series.map(({ key, label }, index) => ({
    key,
    label,
    unit: chart.unit,
    color: chart.series.length > 1 ? seriesColor(chart, index) : undefined,
  }));
}
