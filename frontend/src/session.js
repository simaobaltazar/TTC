// O token e o utilizador ficam no localStorage para o login sobreviver a um refresh.

export function getToken() {
  return localStorage.getItem("token");
}

export function getUser() {
  const text = localStorage.getItem("user");
  return text ? JSON.parse(text) : null;
}

export function saveSession({ token, user }) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}
