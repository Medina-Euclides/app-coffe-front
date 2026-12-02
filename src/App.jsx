import { useEffect, useState } from 'react';
import { BrowserRouter, useNavigate } from 'react-router-dom';
import RoutesApp from './routes/RoutesApp.jsx';
import OfflineCacheNotice from '#components/shared/OfflineCacheNotice';
import { leerLocal } from '#lib/storage';
import { api } from '#services/api';
import { syncNow } from '#services/syncService';
import {
  ACCOUNT_EVENT,
  adoptExistingSession,
  saveActiveUser,
  signOut,
} from '#services/offlineAuth';

function AppRoutes() {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(() =>
    api.auth.hasSession() ? leerLocal('cafesmart_usuario', null) : null,
  );

  useEffect(() => {
    localStorage.removeItem('cafesmart_usuarios');
    // Copias antiguas de datos en localStorage: hoy todo vive en IndexedDB (una sola copia).
    const legacyPrefixes = [
      'cafesmart_fincas_',
      'cafesmart_lotes_',
      'cafesmart_trabajadores_',
      'cafesmart_actividades_',
      'cafesmart_jornadas_',
    ];
    Object.keys(localStorage)
      .filter((key) => legacyPrefixes.some((prefix) => key.startsWith(prefix)))
      .forEach((key) => localStorage.removeItem(key));
    if (!api.auth.hasSession()) {
      localStorage.removeItem('cafesmart_usuario');
    } else {
      void adoptExistingSession(leerLocal('cafesmart_usuario', null));
    }
  }, []);

  // La cuenta cambió en segundo plano (p. ej. se registró en el servidor al volver la señal).
  useEffect(() => {
    const onAccount = (event) => {
      const cambios = event.detail?.user;
      if (!cambios) return;
      setUsuario((actual) => {
        if (!actual) return actual;
        const actualizado = { ...cambios, primerIngreso: actual.primerIngreso };
        localStorage.setItem('cafesmart_usuario', JSON.stringify(actualizado));
        return actualizado;
      });
    };
    window.addEventListener(ACCOUNT_EVENT, onAccount);
    return () => window.removeEventListener(ACCOUNT_EVENT, onAccount);
  }, []);

  const handleLogin = (nuevoUsuario) => {
    localStorage.setItem('cafesmart_usuario', JSON.stringify(nuevoUsuario));
    setUsuario(nuevoUsuario);
    // Descarga los datos de la finca para poder trabajar luego sin conexión.
    void syncNow();
    navigate(
      nuevoUsuario.primerIngreso ? '/configuracion-inicial' : '/inicio',
      { replace: true },
    );
  };

  const handleSetupComplete = () => {
    if (!usuario) {
      throw new Error('No hay una sesión activa para completar la configuración.');
    }

    const usuarioActualizado = { ...usuario, primerIngreso: false };
    localStorage.setItem(
      'cafesmart_usuario',
      JSON.stringify(usuarioActualizado),
    );
    void saveActiveUser(usuarioActualizado);
    setUsuario(usuarioActualizado);
    navigate('/inicio', { replace: true });
  };

  // Los datos y los registros sin enviar se quedan en el celular: se envían cuando esta
  // misma cuenta vuelva a entrar.
  const handleLogout = async () => {
    await signOut();
    localStorage.removeItem('cafesmart_usuario');
    setUsuario(null);
    navigate('/login', { replace: true });
  };

  return (
    <RoutesApp
      onLogin={handleLogin}
      onLogout={handleLogout}
      onModeChange={(registering) =>
        navigate(registering ? '/registro' : '/login', { replace: true })
      }
      onSetupComplete={handleSetupComplete}
      usuario={usuario}
    />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <OfflineCacheNotice />
    </BrowserRouter>
  );
}
