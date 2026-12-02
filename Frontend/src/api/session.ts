const TOKEN_KEY = 'access_token';
let generation = 0;

export interface RequestSession {
  generation: number;
  token: string | null;
}

export function currentSession(): RequestSession {
  return { generation, token: sessionStorage.getItem(TOKEN_KEY) };
}

export function renewSession(): RequestSession {
  generation += 1;
  return currentSession();
}

export function isCurrentSession(session: RequestSession) {
  const current = currentSession();
  return session.generation === current.generation && session.token === current.token;
}
