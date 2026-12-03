// Muestra la respuesta del asistente con el formato básico que suele traer
// (párrafos, **negrita**, *énfasis*, listas con «-» o «1.» y, por si la IA las
// escribe, tablas con «|», que se dibujan como tabla de verdad). Se quitan los
// asteriscos y barras invertidas sueltos. Se arma con elementos de React: nunca se
// inserta HTML del servidor.
import DataTable from './DataTable.jsx';

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;

function renderInline(text, keyPrefix) {
  return text.split(INLINE).map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong className="font-semibold text-foreground" key={key}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return part.replace(/\*/g, '');
  });
}

const BULLET = /^\s*[-•*]\s+/;
const NUMBERED = /^\s*\d+[.)]\s+/;
const HEADING = /^\s*#{1,6}\s+/;
const TABLE_LINE = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((cell) => cell.replace(/\*/g, '').trim());

function TextTable({ lines }) {
  const [header, ...body] = lines.filter((line) => !TABLE_DIVIDER.test(line)).map(cells);
  if (!header || body.length === 0) return null;
  const columns = header.slice(1).map((label, index) => ({ key: `c${index}`, label }));
  const rows = body.map(([label = '', ...values]) => ({
    label,
    ...Object.fromEntries(columns.map(({ key }, index) => [key, values[index] ?? ''])),
  }));
  return <DataTable columns={columns} firstLabel={header[0]} rows={rows} />;
}

// Bloques de texto, listas y tablas en el orden en que llegan.
function splitBlocks(text) {
  const blocks = [];
  for (const chunk of text.split(/\n{2,}/)) {
    let current = null;
    for (const line of chunk.split('\n')) {
      if (!line.trim()) continue;
      const type = TABLE_LINE.test(line) ? 'table' : 'text';
      if (!current || current.type !== type) {
        current = { type, lines: [] };
        blocks.push(current);
      }
      current.lines.push(line);
    }
  }
  return blocks;
}

export default function AnswerText({ text }) {
  const blocks = splitBlocks(text.trim().replace(/\\([*_|#])/g, '$1'));

  return (
    <div className="space-y-3">
      {blocks.map(({ type, lines }, blockIndex) => {
        const key = `b${blockIndex}`;
        if (type === 'table') return <TextTable key={key} lines={lines} />;
        if (lines.every((line) => BULLET.test(line))) {
          return (
            <ul className="list-disc space-y-1 pl-5 marker:text-primary" key={key}>
              {lines.map((line, index) => (
                <li key={index}>{renderInline(line.replace(BULLET, ''), `${key}-${index}`)}</li>
              ))}
            </ul>
          );
        }
        if (lines.every((line) => NUMBERED.test(line))) {
          return (
            <ol className="list-decimal space-y-1 pl-5 marker:font-semibold marker:text-primary" key={key}>
              {lines.map((line, index) => (
                <li key={index}>{renderInline(line.replace(NUMBERED, ''), `${key}-${index}`)}</li>
              ))}
            </ol>
          );
        }
        if (lines.length === 1 && HEADING.test(lines[0])) {
          return (
            <p className="font-semibold text-foreground" key={key}>
              {renderInline(lines[0].replace(HEADING, ''), key)}
            </p>
          );
        }
        return (
          <p className="whitespace-pre-wrap" key={key}>
            {renderInline(lines.join('\n'), key)}
          </p>
        );
      })}
    </div>
  );
}
