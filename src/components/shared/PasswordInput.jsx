// Campo de contraseña con botón para ver u ocultar lo escrito.
// Recibe las mismas props que Input (incluida `ref`, para la validación).
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '#components/ui/input';
import { cn } from '#lib/utils';

export default function PasswordInput({ className, ...props }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const label = visible ? 'Ocultar contraseña' : 'Mostrar contraseña';

  return (
    <div className="relative">
      <Input
        {...props}
        // Visible, el teclado del celular no debe corregir ni poner mayúsculas.
        autoCapitalize="none"
        autoCorrect="off"
        className={cn('pr-13 [&::-ms-reveal]:hidden', className)}
        spellCheck={false}
        type={visible ? 'text' : 'password'}
      />
      <button
        aria-controls={props.id}
        aria-label={label}
        aria-pressed={visible}
        className="absolute top-1/2 right-1 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
        disabled={props.disabled}
        // Evita que el campo pierda el foco y se cierre el teclado al tocar el ojo.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((current) => !current)}
        title={label}
        type="button"
      >
        <Icon aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
