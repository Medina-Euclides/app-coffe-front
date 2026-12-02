// Una respuesta del asistente, de arriba abajo: cifra principal y explicación corta
// en el globo; debajo, la tabla o el gráfico (o el botón para verlo), la palabra
// explicada, la idea para decidir y las preguntas para seguir.
import { forwardRef } from 'react';
import { ChartColumn, Leaf } from 'lucide-react';
import { AmountHighlight } from '#components/shared/DetailDialog';
import { Button } from '#components/ui/button';
import { Message, MessageAvatar, MessageContent } from '#components/ui/message';
import AnswerText from './AnswerText.jsx';
import { ConceptNote, DecisionNote, FollowUps } from './LearningNotes.jsx';
import VisualBlock from './VisualBlock.jsx';

// Círculo pequeño de CafeSmart junto a cada respuesta.
export function AssistantMark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"
    >
      <Leaf className="size-[18px]" strokeWidth={2} />
    </span>
  );
}

const AnswerCard = forwardRef(function AnswerCard(
  { message, onShowChart, onAsk, askDisabled },
  ref,
) {
  const { headline, chart, chartSuggestion, concept, decision, followUps = [] } = message;

  return (
    <div className="space-y-3" ref={ref}>
      <Message className="gap-3">
        <MessageAvatar className="self-start">
          <AssistantMark />
        </MessageAvatar>
        <MessageContent className="min-w-0 max-w-[90%] gap-1">
          <div className="space-y-3 break-words rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3 text-base leading-6 text-foreground">
            {headline && <AmountHighlight label={headline.label} value={headline.value} />}
            <AnswerText text={message.content} />
          </div>
          <span className="text-sm text-muted-foreground">CafeSmart · {message.time}</span>
        </MessageContent>
      </Message>

      {chartSuggestion && (
        <Button
          className="ml-12 h-11 gap-2 rounded-xl px-4 text-base"
          onClick={() => onShowChart(message.id)}
          type="button"
          variant="outline"
        >
          <ChartColumn aria-hidden="true" className="size-4 text-primary" />
          Ver en gráfico
        </Button>
      )}
      {chart && (
        <div data-chart-for={message.id}>
          <VisualBlock visual={chart} />
        </div>
      )}
      {concept && <ConceptNote concept={concept} />}
      {decision && <DecisionNote decision={decision} />}
      {followUps.length > 0 && (
        <FollowUps disabled={askDisabled} items={followUps} onAsk={onAsk} />
      )}
    </div>
  );
});

export default AnswerCard;
