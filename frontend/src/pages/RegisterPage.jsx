import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FormField from "../components/FormField";
import { register } from "../api";

function validate(name, email, password) {
  const errors = {};
  if (name.trim() === "") errors.name = "O nome é obrigatório.";
  else if (name.trim().length > 100) errors.name = "O nome tem no máximo 100 caracteres.";

  if (email.trim() === "") errors.email = "O email é obrigatório.";
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "O email não é válido.";

  if (password.length < 8) errors.password = "A password tem de ter pelo menos 8 caracteres.";
  else if (password.length > 72) errors.password = "A password tem no máximo 72 caracteres.";
  return errors;
}

function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setRegisterError("");

    const newErrors = validate(name, email, password);
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      navigate("/login", { state: { registered: true, email: email.trim() } });
    } catch (error) {
      setRegisterError(error.message);
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <section className="box narrow">
        <h1>Criar conta</h1>

        <form onSubmit={handleSubmit} noValidate>
          <FormField
            id="name"
            label="Nome"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={errors.name}
          />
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
            label="Password (mínimo 8 caracteres)"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
          />

          {registerError && <p className="error" role="alert">{registerError}</p>}

          <button type="submit" className="btn btn-full" disabled={loading}>
            {loading ? "A criar…" : "Criar conta"}
          </button>
        </form>

        <p className="below">
          Já tem conta? <Link to="/login">Entrar</Link>
        </p>
      </section>
    </main>
  );
}

export default RegisterPage;
