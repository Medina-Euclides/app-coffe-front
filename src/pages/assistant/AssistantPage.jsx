import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChartColumn, Cherry, Leaf, LoaderCircle, Mic, Square, Users, Wallet } from 'lucide-react';
import {
  InputGroup,
  InputGroupButton,
  InputGroupTextarea,
} from '#components/ui/input-group';
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageGroup,
} from '#components/ui/message';
import { api } from '#services/api';
import { useOnlineStatus } from '#hooks/useOnlineStatus';
import IconBadge from '#components/shared/IconBadge';
import { useSpeechDictation } from './hooks/useSpeechDictation.js';
import AnswerCard, { AssistantMark } from './components/AnswerCard.jsx';
import { readAnswerParts } from './comparisonChart.js';
import { formatoHora, getFirstName } from '#lib/formatters';
import { guardarLocal, leerLocal } from '#lib/storage';
import { prefersReducedMotion } from '#lib/utils';
import { TEXT_LIMITS } from '#lib/validation';

// Palabras que ya se le explicaron a este productor en este celular: el asistente
// no las repite y así cada conversación enseña algo nuevo.
const MAX_KNOWN_CONCEPTS = 40;
const conceptsKey = (usuario) => `cafesmart:conceptos:${usuario?.id ?? 'anonimo'}`;
// Lo que envía el botón «No entendí, explícame». El servidor reconoce el pedido y
// solo entonces explica palabras sin gráfico.
const EXPLAIN_QUESTION = 'No entendí bien. ¿Me lo explicas más sencillo?';

// Preguntas frecuentes como teclas, con el color de su tema en toda la app
// (recolección = cereza, ingreso = leaf, labor = verde primario).
// `pregunta` es lo que se escribe en la caja al tocar la tecla.
const preguntasSugeridas = [
  {
    label: '¿En qué se fue la plata?',
    detalle: 'Gastos por labor y concepto',
    pregunta: '¿En qué labor se me ha ido más plata este mes?',
    icon: Wallet,
    tone: 'income',
  },
  {
    label: 'Pagos pendientes',
    detalle: 'Cuánto le debes a cada uno',
    pregunta: '¿Cuánto le debo a cada trabajador?',
    icon: Users,
    tone: 'primary',
  },
  {
    label: 'Cosecha por lote',
    detalle: 'Kilos recogidos este mes',
    pregunta: '¿Cuántos kilos he recogido por lote este mes?',
    icon: Cherry,
    tone: 'harvest',
  },
  {
    label: 'Comparar',
    detalle: 'Años, meses, lotes y más',
    pregunta: '¿Qué puedo comparar con mis datos?',
    icon: ChartColumn,
    tone: 'primary',
  },
];

function AssistantPage({ usuario }) {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  // El asistente usa una API externa: sin conexión no se puede preguntar.
  const isOnline = useOnlineStatus();
  const nombre = getFirstName(usuario);
  const nextMessageId = useRef(0);
  const conversationRef = useRef(null);
  const lastAnswerRef = useRef(null);
  // Gráfico que se acaba de abrir con «Ver en gráfico»: la conversación baja hasta él.
  const revealedChartId = useRef(null);
  const [knownConcepts, setKnownConcepts] = useState(() => {
    const saved = leerLocal(conceptsKey(usuario), []);
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  });
  const conversationEndRef = useRef(null);
  const promptRef = useRef(null);
  const dictation = useSpeechDictation({ onText: setPrompt });
  const wasListening = useRef(false);

  // Al terminar de dictar, el foco vuelve a la caja para revisar y enviar.
  useEffect(() => {
    if (wasListening.current && !dictation.listening) promptRef.current?.focus();
    wasListening.current = dictation.listening;
  }, [dictation.listening]);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (!conversation) return;
    // Una respuesta con tabla, gráfico o notas puede ser más alta que la pantalla:
    // se baja solo hasta su inicio para que se lea desde el principio.
    const revealed =
      revealedChartId.current !== null &&
      conversation.querySelector(`[data-chart-for="${revealedChartId.current}"]`);
    revealedChartId.current = null;
    const target = revealed || (isLoading ? null : lastAnswerRef.current);
    const top = target
      ? conversation.scrollTop +
        target.getBoundingClientRect().top -
        conversation.getBoundingClientRect().top
      : conversation.scrollHeight;
    conversation.scrollTo({
      top,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [isLoading, messages]);

  const recordarConcepto = (concept) => {
    if (!concept || knownConcepts.includes(concept.id)) return;
    const next = [...knownConcepts, concept.id].slice(-MAX_KNOWN_CONCEPTS);
    setKnownConcepts(next);
    guardarLocal(conceptsKey(usuario), next);
  };

  const enviarPregunta = (event) => {
    event.preventDefault();
    preguntar(prompt.trim());
  };

  // También la usan las preguntas para seguir: se envían de una vez.
  const preguntar = async (question, { explaining = false } = {}) => {
    if (!question || isLoading || !isOnline) return;
    dictation.stop();

    setPrompt('');
    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: nextMessageId.current++,
        role: 'user',
        content: question,
        time: formatoHora(new Date()),
      },
    ]);
    setIsLoading(true);

    try {
      const history = messages
        .slice(-8)
        .map(({ role, content }) => ({ role, content }));
      const response = await api.assistant.ask(question, history, knownConcepts);
      if (typeof response?.answer !== 'string' || !response.answer.trim()) {
        throw new Error('El servidor no devolvió una respuesta válida.');
      }
      // Cifra, tabla o gráfico (o la sugerencia de verlo) con lo que muestra, palabra
      // explicada, idea para decidir y preguntas para seguir; el historial solo
      // lleva el texto.
      const parts = readAnswerParts(response);
      // Con la sugerencia, la palabra se ve (y se recuerda) al abrir el gráfico.
      if (!parts.chartSuggestion) recordarConcepto(parts.concept);
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: nextMessageId.current++,
          role: 'assistant',
          content: response.answer.trim(),
          ...parts,
          isExplanation: explaining,
          time: formatoHora(new Date()),
        },
      ]);
    } catch (error) {
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: nextMessageId.current++,
          role: 'assistant',
          content: `No pude responder en este momento. ${error.message}`,
          failed: true,
          time: formatoHora(new Date()),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const explicar = () => preguntar(EXPLAIN_QUESTION, { explaining: true });

  const verGrafico = (messageId) => {
    revealedChartId.current = messageId;
    recordarConcepto(messages.find((message) => message.id === messageId)?.concept);
    setMessages((currentMessages) =>
      currentMessages.map((message) =>
        message.id === messageId
          ? { ...message, chart: message.chartSuggestion, chartSuggestion: null }
          : message,
      ),
    );
  };

  const seleccionarPregunta = (pregunta) => {
    setPrompt(pregunta);
    promptRef.current?.focus();
  };

  const puedeEnviar = Boolean(prompt.trim()) && !isLoading && isOnline;
  const ayuda =
    dictation.error ||
    (dictation.listening
      ? 'Habla con calma. Toca el cuadrado para terminar.'
      : !isOnline
        ? 'Sin conexión: el asistente necesita internet. El resto de la app sigue funcionando.'
        : 'Tus cédulas y teléfonos nunca salen de la app.');

  return (
    <section
      aria-label="Asistente CafeSmart"
      className="mx-auto flex min-h-0 w-full max-w-3xl flex-col overflow-hidden"
      style={{ height: 'calc(100dvh - 8rem)' }}
    >
      <div
        aria-label="Conversación con CafeSmart"
        aria-live="polite"
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-1 py-4 sm:px-2 sm:py-8"
        ref={conversationRef}
        role="log"
      >
        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col justify-center pb-4">
            <div className="flex items-center gap-3">
              <IconBadge icon={Leaf} />
              <h2 className="text-balance text-3xl leading-tight text-foreground sm:text-4xl">
                {nombre ? `Hola, ${nombre}` : 'Hola'}
              </h2>
            </div>
            <p className="mt-3 max-w-md text-pretty text-base leading-6 text-ink-soft">
              Pregúntame en qué se te va la plata, cuánto debes o cómo va la
              cosecha, o pídeme comparar un año o un mes con otro. Puedes escribir o
              dictar con el micrófono.
            </p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {preguntasSugeridas.map(({ label, detalle, pregunta, icon, tone }) => (
                <li key={label}>
                  <button
                    className="flex min-h-18 w-full cursor-pointer items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 text-left shadow-[0_3px_0_var(--border-strong)] transition-[background-color,box-shadow,translate] duration-100 hover:bg-tint focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-ring active:translate-y-[3px] active:shadow-[0_0_0_var(--border-strong)] motion-reduce:transition-none"
                    onClick={() => seleccionarPregunta(pregunta)}
                    type="button"
                  >
                    <IconBadge icon={icon} tone={tone} />
                    <span className="min-w-0">
                      <span className="block font-heading text-lg font-semibold leading-tight text-foreground">
                        {label}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{detalle}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <MessageGroup className="gap-6">
            {messages.map((message, index) =>
              message.role === 'user' ? (
                <Message align="end" className="gap-2.5" key={message.id}>
                  <MessageContent className="max-w-[85%] items-end gap-1 sm:max-w-[75%]">
                    <p className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-3 text-base leading-6 text-primary-foreground">
                      {message.content}
                    </p>
                    <span className="text-sm text-muted-foreground">{message.time}</span>
                  </MessageContent>
                </Message>
              ) : (
                <AnswerCard
                  askDisabled={isLoading || !isOnline}
                  key={message.id}
                  message={message}
                  onAsk={preguntar}
                  onExplain={index === messages.length - 1 ? explicar : undefined}
                  onShowChart={verGrafico}
                  ref={index === messages.length - 1 ? lastAnswerRef : null}
                />
              ),
            )}

            {isLoading && (
              <Message className="gap-3">
                <MessageAvatar className="self-start">
                  <AssistantMark />
                </MessageAvatar>
                <MessageContent className="min-w-0">
                  <div
                    className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-border bg-card px-4 py-3 text-base text-muted-foreground"
                    role="status"
                  >
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 text-primary motion-safe:animate-spin"
                    />
                    Pensando…
                  </div>
                </MessageContent>
              </Message>
            )}
          </MessageGroup>
        )}
        <div aria-hidden="true" ref={conversationEndRef} />
      </div>

      <footer className="w-full shrink-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:px-2 sm:pb-3">
        <form onSubmit={enviarPregunta}>
          {/* has-disabled:* anula el gris y la transparencia que InputGroup pone a todo
              el bloque cuando un botón está desactivado (p. ej. Enviar sin texto). */}
          <InputGroup className="min-h-16 items-end rounded-3xl border-border-strong bg-card p-2 shadow-[0_3px_0_var(--border-strong)] transition-[border-color,box-shadow] focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/15 has-disabled:bg-card has-disabled:opacity-100 dark:bg-card">
            <InputGroupTextarea
              aria-label="Escribe tu pregunta"
              autoComplete="off"
              className="min-h-11 max-h-36 px-3 py-2.5 text-base leading-6 text-foreground placeholder:text-muted-foreground"
              maxLength={TEXT_LIMITS.assistantPrompt}
              name="prompt"
              onChange={(event) => setPrompt(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={dictation.listening ? 'Te escucho…' : 'Escribe tu pregunta…'}
              ref={promptRef}
              rows={1}
              value={prompt}
            />
            {/* Sin soporte de voz en el navegador (p. ej. Firefox) no se muestra. */}
            {dictation.supported && (
              <InputGroupButton
                aria-label={dictation.listening ? 'Detener dictado' : 'Dictar pregunta'}
                aria-pressed={dictation.listening}
                className={`size-11 shrink-0 rounded-full ${
                  dictation.listening
                    ? 'bg-destructive text-white ring-4 ring-destructive/25 hover:bg-destructive motion-safe:animate-pulse'
                    : 'bg-muted text-primary hover:bg-secondary'
                } disabled:bg-muted disabled:text-subtle disabled:opacity-100`}
                disabled={!isOnline || isLoading}
                onClick={() =>
                  dictation.listening ? dictation.stop() : dictation.start(prompt)
                }
                title={
                  isOnline
                    ? dictation.listening
                      ? 'Detener dictado'
                      : 'Dictar pregunta'
                    : 'El dictado necesita conexión'
                }
                type="button"
                variant="ghost"
              >
                {dictation.listening ? (
                  <Square aria-hidden="true" className="size-4 fill-white text-white" />
                ) : (
                  <Mic aria-hidden="true" className="size-5" />
                )}
              </InputGroupButton>
            )}
            <InputGroupButton
              aria-label="Enviar pregunta"
              className={`size-11 shrink-0 rounded-full disabled:opacity-100 ${
                puedeEnviar
                  ? 'bg-primary text-primary-foreground shadow-[0_3px_0_var(--relieve)] [--relieve:color-mix(in_oklab,var(--primary),black_45%)] hover:bg-primary-hover active:translate-y-[2px] active:shadow-none'
                  : 'bg-muted text-subtle'
              }`}
              disabled={!puedeEnviar}
              title={isOnline ? 'Enviar pregunta' : 'El asistente necesita conexión'}
              type="submit"
              variant="default"
            >
              <ArrowUp aria-hidden="true" className="size-5" strokeWidth={2.5} />
            </InputGroupButton>
          </InputGroup>
        </form>
        <p
          aria-live="polite"
          className={`mt-2 min-h-5 px-2 text-center text-sm leading-5 ${
            dictation.error ? 'font-semibold text-destructive' : 'text-muted-foreground'
          }`}
        >
          {ayuda}
        </p>
      </footer>
    </section>
  );
}

export default AssistantPage;
