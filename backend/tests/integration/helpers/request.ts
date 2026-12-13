// Origine réseau par scénario pour les tests d'intégration (#373).
//
// `app.request()` de Hono n'a pas de pair TCP : `extractIp` retombe alors sur
// l'adresse partagée 'unknown' et le quota OTP par IP (otp.service.ts) devient
// global à toute la suite — les scénarios se bloquent mutuellement. On injecte
// donc un pair local (127.0.0.1, proxy approuvé en test via TRUSTED_PROXIES)
// et, quand le scénario ne fournit pas déjà de x-forwarded-for, une adresse
// unique par appel : chaque scénario repart sur sa propre origine réseau,
// les quotas explicites restent en vigueur.

interface RequestableApp {
  request: (input: string | URL | Request, init?: RequestInit, env?: unknown) => Response | Promise<Response>;
}

let counter = 0;

function uniqueForwardedIp(): string {
  counter += 1;
  return `10.${(counter >> 16) & 255}.${(counter >> 8) & 255}.${counter & 255}`;
}

export async function testRequest(
  app: RequestableApp,
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has('x-forwarded-for')) headers.set('x-forwarded-for', uniqueForwardedIp());
  return app.request(input, { ...init, headers }, { incoming: { socket: { remoteAddress: '127.0.0.1' } } });
}
