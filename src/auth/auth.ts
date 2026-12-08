// Portal de Reservas → Servidor de Identidad Northwind (I-01), Keycloak 25.
// Flujo de código de autorización con PKCE (ADR-002, INV-05). Los tokens viven solo en memoria:
// el userStore es un InMemoryWebStorage y nunca localStorage ni sessionStorage (ADR-002, ADR-104, INV-06).
// El token de acceso dura 5 minutos y se renueva en silencio con el token de refresco (ADR-104).
import { InMemoryWebStorage, UserManager, WebStorageStateStore, type User, type UserManagerSettings } from 'oidc-client-ts';
import { log } from '../telemetry/telemetry';
// TOTP obligatorio y bloqueo de 15 minutos tras 5 intentos (security, § Salida, I-01) los aplica el Servidor de Identidad
// Northwind en su pantalla de inicio de sesión: el portal no implementa inicio de sesión propio (ADR-002).
export const CALLBACK_PATH = '/auth/callback';

export function authSettings(authority: string, clientId: string, origin: string = window.location.origin): UserManagerSettings {
  return {
    authority,
    client_id: clientId,
    redirect_uri: `${origin}${CALLBACK_PATH}`,
    post_logout_redirect_uri: `${origin}/`,
    response_type: 'code', // código de autorización; oidc-client-ts añade PKCE (S256) a cada solicitud
    scope: 'openid',
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    // El stateStore solo guarda, entre la redirección y el callback, el `state` y el verificador PKCE
    // de una solicitud en curso — ningún token; oidc-client-ts lo borra al procesar el callback.
    stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
    automaticSilentRenew: true,
    loadUserInfo: false,
    // Downstream no disponible: "Falla de autenticación: el Portal de Reservas redirige al inicio de sesión (I-01)"
    //   (interface:portal-de-reservas→servidor-de-identidad-northwind, línea 113) — ver Auth.login().
    // TODO(architecture): "Circuit breaker: [NOT DOCUMENTED]. MTTR: [NOT DOCUMENTED]" (misma parte, línea 113), y
    //   "| timeout | [NOT DOCUMENTED] | [NOT DOCUMENTED] |", "| fallo parcial | [NOT DOCUMENTED] | [NOT DOCUMENTED] |",
    //   "| versiones incompatibles | [NOT DOCUMENTED] | [NOT DOCUMENTED] |" (líneas 112, 115, 116). Sin timeout, reintento
    //   ni circuit breaker propios: un fallo deja al usuario sin sesión ("sin sesión no hay operación", F-01 fase 1).
  };
}

export class Auth {
  private user: User | null = null;
  private readonly listeners = new Set<(user: User | null) => void>();

  constructor(private readonly manager: UserManager) {
    manager.events.addUserLoaded((user) => this.set(user));
    manager.events.addUserUnloaded(() => this.set(null));
    manager.events.addSilentRenewError((error) => {
      log('warn', 'Renovación silenciosa fallida; se pide un nuevo inicio de sesión', { error: error.message });
      void this.login();
    });
  }

  /** Completa el callback OIDC si la URL lo es; si no, recupera la sesión en memoria (vacía tras una recarga). */
  async start(location: Location = window.location): Promise<User | null> {
    if (location.pathname === CALLBACK_PATH) {
      const user = await this.manager.signinRedirectCallback(location.href);
      window.history.replaceState(null, '', '/');
      log('info', 'Inicio de sesión completado');
      this.set(user);
      return user;
    }
    this.set(await this.manager.getUser());
    return this.user;
  }

  /** Falla de autenticación: el Portal de Reservas redirige al inicio de sesión (I-01). */
  login(): Promise<void> {
    return this.manager.signinRedirect();
  }

  logout(): Promise<void> {
    return this.manager.signoutRedirect();
  }

  /** Token de acceso vigente, o null: sin token no se llama al Servicio de Reservas (deny by default). */
  accessToken(): string | null {
    if (!this.user || this.user.expired) return null;
    return this.user.access_token;
  }

  current(): User | null {
    return this.user;
  }

  subscribe(listener: (user: User | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(user: User | null): void {
    this.user = user;
    for (const listener of this.listeners) listener(user);
  }
}
