import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import FormField from "../components/FormField";
import { login } from "../api";

function LoginPage({ onLogin }) {
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setLoginError("");

    const newErrors = {};
    if (email.trim() === "") newErrors.email = "O email é obrigatório.";
    if (password === "") newErrors.password = "A password é obrigatória.";
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      const session = await login({ email: email.trim(), password });
      onLogin(session);
    } catch (error) {
      setLoginError(error.status === 401 ? "Email ou password incorretos." : error.message);
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <section className="box narrow">
        <h1>Entrar</h1>

        {location.state?.registered && (
          <p className="success top" role="status">Conta criada. Já pode entrar.</p>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
          />

          {loginError && <p className="error" role="alert">{loginError}</p>}

          <button type="submit" className="btn btn-full" disabled={loading}>
            {loading ? "A entrar…" : "Entrar"}
          </button>
        </form>

        <p className="below">
          Não tem conta? <Link to="/register">Criar conta</Link>
        </p>
      </section>
    </main>
  );
}

export default LoginPage;
