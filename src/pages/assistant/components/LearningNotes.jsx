// Partes de la respuesta que ayudan a entender y decidir. Van debajo del gráfico o
// la tabla; sin ellos, el productor pide la explicación con «No entendí, explícame».
import { CircleHelp, Lightbulb, Sprout } from 'lucide-react';

function Note({ icon: Icon, title, children, className }) {
  return (
    <section className={`flex gap-3 rounded-2xl border border-border px-4 py-3.5 ${className}`}>
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-primary"
      >
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <div className="min-w-0 space-y-1 text-base leading-6 text-foreground">
        <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
        {children}
      </div>
    </section>
  );
}

function ConceptText({ concept, withWord }) {
  return (
    <>
      <p>
        {withWord && <span className="font-semibold">{concept.word}: </span>}
        {concept.meaning}
      </p>
      {concept.example && (
        <p className="text-ink-soft">
          <span className="font-semibold text-foreground">Con tus datos: </span>
          {concept.example}
        </p>
      )}
    </>
  );
}

// Debajo del gráfico o la tabla: qué muestra y, si hace falta, una palabra.
export function VisualExplanation({ kind, reading, concept }) {
  if (!reading && !concept) return null;
  const title = kind === 'tabla' ? '¿Qué muestra esta tabla?' : '¿Qué muestra este gráfico?';
  return (
    <Note className="bg-tint" icon={Lightbulb} title={title}>
      {reading && <p>{reading}</p>}
      {concept && <ConceptText concept={concept} withWord />}
    </Note>
  );
}

// Solo cuando el productor pidió que le explicaran.
export function ConceptNote({ concept }) {
  return (
    <Note className="bg-tint" icon={Lightbulb} title={`¿Qué significa «${concept.word}»?`}>
      <ConceptText concept={concept} />
    </Note>
  );
}

export function DecisionNote({ decision }) {
  return (
    <Note className="bg-leaf-soft" icon={Sprout} title="Para decidir">
      <p>{decision}</p>
    </Note>
  );
}

const pillClass =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-2 text-left text-base leading-5 font-medium text-primary transition-colors hover:bg-tint focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60';

export function FollowUps({ items, disabled, onAsk, onExplain }) {
  if (items.length === 0 && !onExplain) return null;
  return (
    <nav aria-label="Preguntas para seguir">
      <p className="mb-2 text-sm text-muted-foreground">Puedes seguir con:</p>
      <ul className="flex flex-wrap gap-2">
        {items.map(({ label, question }) => (
          <li key={question}>
            <button
              className={pillClass}
              disabled={disabled}
              onClick={() => onAsk(question)}
              title={question}
              type="button"
            >
              {label}
            </button>
          </li>
        ))}
        {onExplain && (
          <li>
            <button className={pillClass} disabled={disabled} onClick={onExplain} type="button">
              <CircleHelp aria-hidden="true" className="size-4" />
              No entendí, explícame
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
