// Modal para destrabar la sincronización cuando la cuenta necesita algo de la persona:
//  - kind="registration": la cuenta creada sin conexión fue rechazada por el servidor
//    (p. ej. el correo ya existe). Se corrige el correo o la contraseña y se reintenta.
//  - kind="password": la sesión del servidor venció. Se escribe la contraseña de nuevo.
// Se monta solo mientras está abierto, así cada vez empieza limpio.
import { useEffect, useState } from 'react';
import FormDialog from '#components/shared/FormDialog';
import { TextField } from '#components/shared/FormFields';
import { useFormFeedback } from '#hooks/useFormFeedback';
import {
  getActiveAccount,
  reconnect,
  updatePendingRegistration,
} from '#services/offlineAuth';
import { syncNow } from '#services/syncService';
import {
  TEXT_LIMITS,
  sanitizeEmail,
  validateEmail,
  validateNewPassword,
} from '#lib/validation';

const COPY = {
  registration: {
    title: 'Activa tu cuenta',
    description:
      'Creaste la cuenta sin internet y el servidor no la aceptó. Revisa el correo o la contraseña. Si ya tenías una cuenta con este correo, escribe su contraseña.',
    submitLabel: 'Activar cuenta',
  },
  password: {
    title: 'Escribe tu contraseña',
    description:
      'Pasó mucho tiempo sin conexión. Escribe tu contraseña para enviar tus registros al servidor.',
    submitLabel: 'Enviar registros',
  },
};

export default function AccountSyncDialog({ kind, onClose, serverMessage }) {
  const feedback = useFormFeedback();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const copy = COPY[kind] || COPY.password;

  useEffect(() => {
    let vigente = true;
    void getActiveAccount().then((account) => {
      if (vigente) setCorreo(account?.user?.email || '');
    });
    return () => {
      vigente = false;
    };
  }, []);

  const enviar = async () => {
    if (kind === 'registration') {
      await updatePendingRegistration({ email: correo.trim(), password });
    } else {
      await reconnect(password);
    }
    const resultado = await syncNow();
    if (resultado.account) return 'El servidor aún no acepta los datos. Revísalos e inténtalo de nuevo.';
    if (resultado.error) return resultado.error.message;
    return '';
  };

  return (
    <FormDialog
      description={serverMessage ? `${copy.description} (${serverMessage})` : copy.description}
      feedback={feedback}
      onOpenChange={(nextOpen) => !nextOpen && onClose()}
      onSubmit={enviar}
      open
      submitLabel={copy.submitLabel}
      title={copy.title}
    >
      {kind === 'registration' && (
        <TextField
          autoComplete="email"
          feedback={feedback}
          id="cuenta-correo"
          label="Correo electrónico"
          maxLength={TEXT_LIMITS.email}
          onChange={(e) => setCorreo(e.target.value)}
          required
          sanitize={sanitizeEmail}
          spellCheck={false}
          type="email"
          validate={validateEmail}
          value={correo}
        />
      )}
      <TextField
        autoComplete={kind === 'registration' ? 'new-password' : 'current-password'}
        feedback={feedback}
        id="cuenta-contrasena"
        label="Contraseña"
        maxLength={TEXT_LIMITS.password}
        onChange={(e) => setPassword(e.target.value)}
        required
        type="password"
        validate={
          kind === 'registration'
            ? (value) => validateNewPassword(value, { email: correo })
            : undefined
        }
        value={password}
      />
    </FormDialog>
  );
}
