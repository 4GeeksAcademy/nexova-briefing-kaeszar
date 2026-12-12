const TOKEN_KEY = "nexova_access_token";

function redirectToLogin() {
  window.localStorage.removeItem(TOKEN_KEY);
  if (window.location.pathname !== "/login") window.location.replace("/login");
}

export async function fetchProtectedNexovaApi(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = window.localStorage.getItem(TOKEN_KEY);
  if (!token) {
    redirectToLogin();
    throw new Error("La sesión no está disponible. Inicia sesión de nuevo.");
  }
  headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(input, { ...init, headers });
  if (response.status === 401) {
    redirectToLogin();
    throw new Error("La sesión ha caducado. Inicia sesión de nuevo.");
  }
  return response;
}
