// Campo de fecha: se escribe como día/mes/año (las barras se ponen solas) y el
// botón de la derecha abre el calendario de shadcn con selectores de mes y año.
// `value` y `onChange` usan la clave local YYYY-MM-DD.
//
//   <DateField feedback={feedback} id="workday-date" label="¿Qué día?"
//     max={hoy()} min={MIN_RECORD_DATE} onChange={setDate} value={date} />
import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { es } from 'react-day-picker/locale';
import { Calendar } from '#components/ui/calendar';
import { Input } from '#components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { FormField } from '#components/shared/FormFeedback';
import { useValidatedInput } from '#hooks/useValidatedInput';
import { parseLocalDate, toDateKey } from '#lib/dates';
import { formatoFechaNumerica } from '#lib/formatters';
import { cn } from '#lib/utils';

// Solo dígitos, con las barras en su sitio: «0511» → «05/11/».
function maskDate(raw) {
  const digits = String(raw).replace(/\D/g, '').slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)];
  let masked = parts[0];
  if (digits.length > 2 || (digits.length === 2 && raw.endsWith('/'))) masked += `/${parts[1]}`;
  if (digits.length > 4 || (digits.length === 4 && raw.endsWith('/'))) masked += `/${parts[2]}`;
  return masked;
}

// «05/11/2026» → { key: '2026-11-05' } o { error } si está incompleta o no existe.
function parseDate(text) {
  const digits = String(text).replace(/\D/g, '');
  if (!digits) return { key: '' };
  if (digits.length < 8) return { error: 'Escribe la fecha completa: día/mes/año.' };
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return { error: 'Esa fecha no existe. Revisa el día y el mes.' };
  }
  return { key: toDateKey(date) };
}

function validateDate(text, { min, max }) {
  const { key, error } = parseDate(text);
  if (error) return error;
  if (key && max && key > max) return 'La fecha no puede ser posterior a hoy.';
  if (key && min && key < min) return 'Revisa el año de la fecha.';
  return '';
}

export default function DateField({
  feedback,
  id,
  label,
  labelClassName,
  hint,
  className,
  fieldClassName,
  value,
  onChange,
  min,
  max,
  disabled = false,
  required = true,
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => formatoFechaNumerica(value));
  const [syncedValue, setSyncedValue] = useState(value);

  // Si la fecha cambia desde fuera (calendario, registro cargado para editar),
  // el texto la sigue; si ya dice esa misma fecha, se deja como está.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (parseDate(text).key !== value) setText(formatoFechaNumerica(value));
  }

  const validate = (current) => validateDate(current, { min, max });
  const { ref, onChange: handleChange } = useValidatedInput({
    value: text,
    sanitize: maskDate,
    validate,
    onChange: (event) => {
      const next = event.target.value;
      setText(next);
      const { key } = parseDate(next);
      if (key && !validate(next) && key !== value) onChange?.(key);
    },
  });

  const selected = parseLocalDate(value) ?? undefined;
  const minDate = parseLocalDate(min) ?? undefined;
  const maxDate = parseLocalDate(max) ?? undefined;
  const fieldState = feedback ? feedback.field(id) : {};

  const pick = (date) => {
    if (!date) return;
    const key = toDateKey(date);
    setText(formatoFechaNumerica(key));
    onChange?.(key);
    feedback?.clearField?.(id);
    setOpen(false);
  };

  return (
    <FormField
      {...fieldState}
      className={fieldClassName}
      hint={hint}
      htmlFor={id}
      label={label}
      labelClassName={labelClassName}
    >
      <div className="relative">
        <Input
          aria-invalid={fieldState.invalid || undefined}
          autoComplete="off"
          className={cn(
            'h-12 rounded-xl bg-card px-3 pr-13 text-base font-semibold tabular-nums text-foreground placeholder:font-normal',
            className,
          )}
          data-required-message="Escribe la fecha: día/mes/año."
          disabled={disabled}
          enterKeyHint="next"
          id={id}
          inputMode="numeric"
          maxLength={10}
          onChange={handleChange}
          placeholder="dd/mm/aaaa"
          ref={ref}
          required={required}
          type="text"
          value={text}
        />

        <Popover onOpenChange={setOpen} open={open}>
          <PopoverTrigger
            aria-label="Abrir calendario"
            className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-primary transition-colors hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:bg-secondary"
            disabled={disabled}
            title="Abrir calendario"
          >
            <CalendarDays aria-hidden="true" className="size-5" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto overflow-hidden rounded-xl p-0">
            <Calendar
              autoFocus
              captionLayout="dropdown"
              className="p-3 [--cell-radius:var(--radius-lg)] [--cell-size:--spacing(10)] sm:[--cell-size:--spacing(11)]"
              classNames={{
                dropdowns: 'flex h-(--cell-size) w-full items-center justify-center gap-2 text-sm font-medium',
                dropdown_root:
                  'relative rounded-lg border border-input bg-card has-focus:border-ring has-focus:ring-3 has-focus:ring-ring/50',
                caption_label:
                  'flex h-9 items-center gap-1 rounded-lg pr-2 pl-3 text-sm font-medium capitalize [&>svg]:size-4 [&>svg]:text-muted-foreground',
                weekday:
                  'flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal capitalize text-muted-foreground select-none',
              }}
              defaultMonth={selected ?? maxDate}
              disabled={[
                ...(minDate ? [{ before: minDate }] : []),
                ...(maxDate ? [{ after: maxDate }] : []),
              ]}
              endMonth={maxDate}
              locale={es}
              mode="single"
              onSelect={pick}
              required
              selected={selected}
              startMonth={minDate}
            />
          </PopoverContent>
        </Popover>
      </div>
    </FormField>
  );
}
