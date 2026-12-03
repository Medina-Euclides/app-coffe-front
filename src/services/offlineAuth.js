// Inicio de sesión y registro que también funcionan sin conexión.
//
// Cada cuenta que entra en el celular queda guardada en IndexedDB (tabla `accounts`) con:
//  - un verificador de la contraseña (PBKDF2 con sal; nunca la contraseña en claro),
//  - los datos del usuario y sus tokens (para seguir sincronizando al volver la señal),
//  - `pendingRegistration`: solo en cuentas creadas sin conexión. Guarda los datos del
//    registro, contraseña incluida, hasta que el servidor crea la cuenta; luego se borra.
//
// Los datos de la finca (caché + cola) pertenecen a una sola cuenta (`meta.ownerEmail`):
// cerrar sesión no los borra; solo se borran cuando entra una cuenta distinta.
import { db, newId } from '#lib/db';
import { api, isNetworkError, LOCAL_SESSION_KEY } from './api.js';
import { isOnline } from './connectivity.js';
import { clearLocalData } from './offlineStore.js';
import { contarPendientes } from './syncQueue.js';

export const ACCOUNT_EVENT = 'cafesmart:account-changed';
const PBKDF2_ITERATIONS = 150_000;
const OWNER_KEY = 'ownerEmail';

const accountKey = (email) => String(email ?? '').trim().toLowerCase();

// ---------------------------------------------------------------------------
// Verificador de contraseña
// ---------------------------------------------------------------------------
// crypto.subtle solo existe en HTTPS o localhost.
const canHash = () => typeof crypto !== 'undefined' && Boolean(crypto.subtle);

const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((pair) => parseInt(pair, 16)));

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

async function makeVerifier(password) {
  if (!canHash()) return { salt: null, hash: null };
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await hashPassword(password, salt) };
}

async function passwordMatches(account, password) {
  if (!account?.salt || !account?.hash || !canHash()) return false;
  return (await hashPassword(password, account.salt)) === account.hash;
}

// ---------------------------------------------------------------------------
// Sesión activa y dueño de los datos
// ---------------------------------------------------------------------------
export const getActiveEmail = () => localStorage.getItem(LOCAL_SESSION_KEY) || '';

export async function getActiveAccount() {
  const email = getActiveEmail();
  return email ? db.accounts.get(email) : null;
}

const notifyAccount = (user) =>
  window.dispatchEvent(new CustomEvent(ACCOUNT_EVENT, { detail: { user } }));

// Registros sin enviar que son de OTRA cuenta (se perderían si entra `email`).
export async function pendingFromOtherAccount(email) {
  const owner = (await db.meta.get(OWNER_KEY))?.value;
  if (!owner || owner === accountKey(email)) return 0;
  return contarPendientes();
}

async function activate(email) {
  const key = accountKey(email);
  const owner = (await db.meta.get(OWNER_KEY))?.value;
  if (owner && owner !== key) await clearLocalData();
  await db.meta.put({ key: OWNER_KEY, value: key });
  localStorage.setItem(LOCAL_SESSION_KEY, key);
}

// Guarda (o actualiza) la cuenta tras un inicio de sesión exitoso en el servidor.
async function rememberAccount({ email, password, user }) {
  const key = accountKey(email);
  const previous = await db.accounts.get(key);
  const merged = previous?.user?.primerIngreso ? { ...user, primerIngreso: true } : user;
  await db.accounts.put({
    ...(previous || {}),
    email: key,
    ...(await makeVerifier(password)),
    user: merged,
    tokens: api.auth.getTokens(),
    pendingRegistration: null,
    registrationError: null,
    failedAttempts: 0,
    lockedUntil: null,
  });
  return merged;
}

// Actualiza los datos del usuario de la cuenta activa (p. ej. al terminar la configuración).
export async function saveActiveUser(user) {
  const email = getActiveEmail();
  if (email) await db.accounts.update(email, { user });
}

// Sesiones abiertas antes de esta versión: registra la cuenta (sin verificador, que se
// crea en el próximo inicio de sesión con internet) para que el cierre de sesión guarde sus tokens.
export async function adoptExistingSession(user) {
  if (getActiveEmail() || !user?.email || !api.auth.hasTokens()) return;
  const key = accountKey(user.email);
  if (!(await db.accounts.get(key))) {
    await db.accounts.put({ email: key, salt: null, hash: null, user, tokens: null });
  }
  if (!(await db.meta.get(OWNER_KEY))) await db.meta.put({ key: OWNER_KEY, value: key });
  localStorage.setItem(LOCAL_SESSION_KEY, key);
}

// ---------------------------------------------------------------------------
// Entrar, registrarse y salir
// ---------------------------------------------------------------------------
// Sin internet nadie frena los intentos: desde el 5.º fallo seguido hay que esperar
// 30 s, y la espera se duplica en cada fallo (máximo 15 min).
const FREE_ATTEMPTS = 4;
const FIRST_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;

function lockDuration(failedAttempts) {
  if (failedAttempts <= FREE_ATTEMPTS) return 0;
  return Math.min(MAX_LOCK_MS, FIRST_LOCK_MS * 2 ** (failedAttempts - FREE_ATTEMPTS - 1));
}

function lockedError(ms) {
  const seconds = Math.ceil(ms / 1000);
  const wait =
    seconds < 60 ? `${seconds} segundos` : `${Math.ceil(seconds / 60)} minuto(s)`;
  return new Error(`Demasiados intentos con contraseña incorrecta. Espera ${wait} y vuelve a intentarlo.`);
}

async function signInOffline(email, password) {
  const account = await db.accounts.get(accountKey(email));
  if (!account) {
    throw new Error(
      'Este correo nunca ha entrado en este celular. Para entrar la primera vez necesitas internet.',
    );
  }
  if (!account.hash) {
    throw new Error(
      'Para poder entrar sin internet, inicia sesión una vez con internet en este celular.',
    );
  }
  if (!canHash()) {
    throw new Error('Este navegador no permite entrar sin internet. Conéctate e inténtalo de nuevo.');
  }
  const waitMs = (account.lockedUntil || 0) - Date.now();
  if (waitMs > 0) throw lockedError(waitMs);
  if (!(await passwordMatches(account, password))) {
    const failedAttempts = (account.failedAttempts || 0) + 1;
    const lockMs = lockDuration(failedAttempts);
    await db.accounts.update(account.email, {
      failedAttempts,
      lockedUntil: lockMs ? Date.now() + lockMs : null,
    });
    if (lockMs) throw lockedError(lockMs);
    throw new Error('Correo o contraseña incorrectos.');
  }
  if (account.failedAttempts) {
    await db.accounts.update(account.email, { failedAttempts: 0, lockedUntil: null });
  }
  if (account.tokens) api.auth.setTokens(account.tokens);
  await activate(email);
  return { user: account.user, offline: true };
}

export async function signIn(email, password) {
  // Cuenta creada sin conexión y aún no registrada: el servidor no la conoce todavía.
  const local = await db.accounts.get(accountKey(email));
  if (local?.pendingRegistration) return signInOffline(email, password);

  if (isOnline()) {
    try {
      const sesion = await api.auth.login({ email, password });
      const user = await rememberAccount({ email, password, user: sesion.user });
      await activate(email);
      return { user, offline: false };
    } catch (error) {
      if (!isNetworkError(error)) throw error;
    }
  }
  return signInOffline(email, password);
}

async function signUpOffline(datos) {
  if (!canHash()) {
    throw new Error(
      'Este navegador no permite crear la cuenta sin internet. Conéctate e inténtalo de nuevo.',
    );
  }
  const key = accountKey(datos.email);
  if (await db.accounts.get(key)) {
    throw new Error('Ya hay una cuenta con este correo en este celular. Inicia sesión.');
  }
  const user = {
    id: `local-${newId()}`,
    email: datos.email,
    first_name: datos.first_name,
    last_name: datos.last_name,
    phone_number: datos.phone_number,
    full_name: [datos.first_name, datos.last_name].filter(Boolean).join(' '),
    primerIngreso: true,
  };
  await db.accounts.put({
    email: key,
    ...(await makeVerifier(datos.password)),
    user,
    tokens: null,
    pendingRegistration: { ...datos },
    registrationError: null,
  });
  api.auth.clearTokens();
  await activate(datos.email);
  return { user, offline: true };
}

export async function signUp(datos) {
  if (isOnline()) {
    try {
      await api.auth.registro(datos);
    } catch (error) {
      if (!isNetworkError(error)) throw error;
      return signUpOffline(datos);
    }
    const sesion = await api.auth.login({ email: datos.email, password: datos.password });
    const user = await rememberAccount({
      email: datos.email,
      password: datos.password,
      user: { ...sesion.user, primerIngreso: true },
    });
    await activate(datos.email);
    return { user, offline: false };
  }
  return signUpOffline(datos);
}

// Cierra la sesión sin borrar los datos: los tokens quedan guardados en la cuenta para
// que, al volver a entrar (incluso sin señal), la sincronización siga sin pedir nada.
export async function signOut() {
  const email = getActiveEmail();
  if (email) await db.accounts.update(email, { tokens: api.auth.getTokens() });
  api.auth.clearTokens();
  localStorage.removeItem(LOCAL_SESSION_KEY);
}

// ---------------------------------------------------------------------------
// Al volver la señal
// ---------------------------------------------------------------------------
function moveLocalKey(prefix, fromId, toId) {
  const value = localStorage.getItem(`${prefix}${fromId}`);
  if (value === null) return;
  localStorage.setItem(`${prefix}${toId}`, value);
  localStorage.removeItem(`${prefix}${fromId}`);
}

// Crea en el servidor la cuenta registrada sin conexión. Si el servidor dice que el correo
// ya existe se intenta entrar con la misma contraseña (p. ej. el registro sí llegó antes).
// Lanza el error del servidor si no se pudo; un error de red se relanza tal cual.
export async function completePendingRegistration() {
  const account = await getActiveAccount();
  const datos = account?.pendingRegistration;
  if (!datos) return null;

  let registroError = null;
  try {
    await api.auth.registro(datos);
  } catch (error) {
    if (isNetworkError(error)) throw error;
    registroError = error;
  }

  let sesion;
  try {
    sesion = await api.auth.login({ email: datos.email, password: datos.password });
  } catch (error) {
    if (isNetworkError(error)) throw error;
    const failure = registroError || error;
    await db.accounts.update(account.email, { registrationError: failure.message });
    throw failure;
  }

  const user = { ...sesion.user, primerIngreso: account.user?.primerIngreso || false };
  await db.accounts.update(account.email, {
    user,
    tokens: api.auth.getTokens(),
    pendingRegistration: null,
    registrationError: null,
  });
  moveLocalKey('cafesmart_finca_activa_', account.user?.id, user.id);
  moveLocalKey('cafesmart:conceptos:', account.user?.id, user.id);
  notifyAccount(user);
  return user;
}

// Corrige correo y/o contraseña de un registro hecho sin conexión que el servidor rechazó.
export async function updatePendingRegistration({ email, password }) {
  const account = await getActiveAccount();
  if (!account?.pendingRegistration) return;
  const newKey = accountKey(email);
  if (newKey !== account.email && (await db.accounts.get(newKey))) {
    throw new Error('Ya hay una cuenta con este correo en este celular.');
  }
  const user = { ...account.user, email: email.trim() };
  const updated = {
    ...account,
    email: newKey,
    ...(await makeVerifier(password)),
    user,
    pendingRegistration: { ...account.pendingRegistration, email: email.trim(), password },
    registrationError: null,
  };
  await db.transaction('rw', db.accounts, db.meta, async () => {
    await db.accounts.delete(account.email);
    await db.accounts.put(updated);
    await db.meta.put({ key: OWNER_KEY, value: newKey });
  });
  localStorage.setItem(LOCAL_SESSION_KEY, newKey);
  notifyAccount(user);
}

// La sesión del servidor venció: vuelve a entrar con la contraseña sin salir de la app.
export async function reconnect(password) {
  const account = await getActiveAccount();
  const email = account?.user?.email || account?.email;
  if (!email) throw new Error('No hay una sesión abierta. Cierra sesión y vuelve a entrar.');
  const sesion = await api.auth.login({ email, password });
  const user = await rememberAccount({
    email,
    password,
    user: { ...sesion.user, primerIngreso: account.user?.primerIngreso || false },
  });
  notifyAccount(user);
  return user;
}
