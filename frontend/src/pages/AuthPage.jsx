import { useState } from "react";
import { ArrowRight, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function AuthPage() {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") {
        await register(form);
      } else {
        await login({ email: form.email, password: form.password });
      }
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-panel">
        <div className="auth-copy">
          <span className="eyebrow">DataForge AI</span>
          <h1>No-code AutoML for real tabular projects</h1>
          <p>
            Upload a dataset, inspect data quality, train models, explain decisions, and export a deployable prediction API from one professional workspace.
          </p>
          <div className="auth-proof">
            <span>EDA</span>
            <span>Model comparison</span>
            <span>AI analyst</span>
            <span>FastAPI export</span>
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div>
            <span className="eyebrow">{mode === "login" ? "Welcome back" : "Create account"}</span>
            <h2>{mode === "login" ? "Sign in to your workspace" : "Start a new workspace"}</h2>
          </div>

          {mode === "signup" ? (
            <label className="input-row">
              <UserRound size={18} />
              <input
                placeholder="Full name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </label>
          ) : null}

          <label className="input-row">
            <Mail size={18} />
            <input
              placeholder="Email address"
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              required
            />
          </label>

          <label className="input-row">
            <LockKeyhole size={18} />
            <input
              placeholder="Password"
              type="password"
              minLength={8}
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              required
            />
          </label>

          {error ? <p className="form-error">{error}</p> : null}

          <button className="primary-action" disabled={busy} type="submit">
            {busy ? "Please wait" : mode === "login" ? "Sign in" : "Create account"}
            <ArrowRight size={18} />
          </button>

          <button className="text-button" type="button" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? "Need an account? Create one" : "Already have an account? Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
