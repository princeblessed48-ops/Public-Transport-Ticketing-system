import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api, { apiError, unwrap } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Notice from "../../components/common/Notice";
import { InlineLoading, LoadingState } from "../../components/common/PageStates";
import PasswordField from "../../components/common/PasswordField";
import { FieldError, FormErrorSummary, validateForm } from "../../components/common/FormFeedback";

function AuthFrame({ eyebrow, title, children, footer }) {
  return (
    <main className="auth-page">
      <div className="auth-panel">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {children}
        {footer}
      </div>
      <div className="auth-aside">
        <span className="aside-number">01</span>
        <p>Travel between cities and states with less waiting and more certainty.</p>
      </div>
    </main>
  );
}
function Field({ label, name, error, ...props }) {
  const id = `auth-${name}`;
  return (
    <label className="field">
      <span>{label}</span>
      <input id={id} name={name} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
      <FieldError id={`${id}-error`} error={error} />
    </label>
  );
}

export function VerifyEmail() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, message: "", error: "" });
  useEffect(() => {
    api.post(`/api/auth/verify-email/${encodeURIComponent(token)}`)
      .then((response) => setState({ loading: false, message: unwrap(response).message, error: "" }))
      .catch((error) => setState({ loading: false, message: "", error: apiError(error) }));
  }, []);
  return (
    <AuthFrame eyebrow="ACCOUNT SECURITY" title="Verify email">
      {state.loading && <LoadingState label="Verifying email..." />}
      <Notice type="success">{state.message}</Notice>
      <Notice>{state.error}</Notice>
      {!state.loading && <Link className="button button-primary" to="/login">Continue to login</Link>}
    </AuthFrame>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [state, setState] = useState({ loading: false, error: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const submit = async (event) => {
    event.preventDefault();
    const errors = validateForm(event.currentTarget);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setState({ loading: false, error: "Please correct the highlighted fields." });
      return;
    }
    setFieldErrors({});
    setState({ loading: true, error: "" });
    try {
      const data = unwrap(await api.post("/api/auth/login", form));
      login(data.data);
      navigate(
        data.data.user.role === "admin"
          ? "/admin"
          : location.state?.from
            ? `${location.state.from.pathname}${location.state.from.search || ""}${location.state.from.hash || ""}`
            : "/dashboard",
        { replace: true },
      );
    } catch (error) {
      setState({ loading: false, error: apiError(error) });
    }
  };
  return (
    <AuthFrame eyebrow="WELCOME BACK" title="Log in to your routes">
      <FormErrorSummary errors={fieldErrors} message={state.error} />
      <form noValidate onSubmit={submit} className="form-stack">
        <Field
          label="Email"
          name="email"
          error={fieldErrors.email}
          type="email"
          required
          value={form.email}
          onChange={(e) => { setForm((current) => ({ ...current, email: e.target.value })); setFieldErrors((current) => ({ ...current, email: "" })); setState((current) => ({ ...current, error: "" })); }}
        />
        <PasswordField label="Password" name="password" error={fieldErrors.password} required value={form.password} onChange={(e) => { setForm((current) => ({ ...current, password: e.target.value })); setFieldErrors((current) => ({ ...current, password: "" })); setState((current) => ({ ...current, error: "" })); }} />
        <button type="submit" className="button button-primary" disabled={state.loading}>
          {state.loading ? <InlineLoading label="Logging in..." /> : "Log in"}
        </button>
      </form>
      <Link className="form-link" to="/forgot-password">
        Forgot your password?
      </Link>
      <p className="auth-foot">
        New to Routely? <Link to="/register">Create an account</Link>
      </p>
    </AuthFrame>
  );
}

export function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "", termsAccepted: false });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [state, setState] = useState({
    loading: false,
    error: "",
    success: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const submit = async (event) => {
    event.preventDefault();
    const extraErrors = {};
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
      extraErrors.password = "Use at least 8 characters, including a letter and a number.";
    if (form.password !== form.confirmPassword)
      extraErrors.confirmPassword = "Passwords do not match.";
    const errors = validateForm(event.currentTarget, extraErrors);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setState((current) => ({ ...current, loading: false, error: "Please correct the highlighted fields.", success: "" }));
      return;
    }
    setFieldErrors({});
    setState({ loading: true, error: "", success: "" });
    try {
      const data = unwrap(await api.post("/api/auth/register", form));
      setState({
        loading: false,
        error: "",
        success: data.message || "Account created successfully.",
      });
      setTimeout(() => navigate("/login"), 1200);
    } catch (error) {
      setState({ loading: false, error: apiError(error), success: "" });
    }
  };
  return (
    <AuthFrame eyebrow="JOIN ROUTELY" title="Your next trip is closer">
      <Notice type="success">{state.success}</Notice>
      <FormErrorSummary errors={fieldErrors} message={state.error} />
      <form noValidate onSubmit={submit} className="form-stack">
        <Field
          label="Full name"
          name="name"
          error={fieldErrors.name}
          required
          value={form.name}
          onChange={(e) => { setForm((current) => ({ ...current, name: e.target.value })); setFieldErrors((current) => ({ ...current, name: "" })); setState((current) => ({ ...current, error: "" })); }}
        />
        <Field
          label="Email"
          name="email"
          error={fieldErrors.email}
          type="email"
          required
          value={form.email}
          onChange={(e) => { setForm((current) => ({ ...current, email: e.target.value })); setFieldErrors((current) => ({ ...current, email: "" })); setState((current) => ({ ...current, error: "" })); }}
        />
        <PasswordField label="Password" name="password" error={fieldErrors.password} autoComplete="new-password" minLength="8" pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" data-error-message="Use at least 8 characters, including a letter and a number." required value={form.password} onChange={(e) => { setForm((current) => ({ ...current, password: e.target.value })); setFieldErrors((current) => ({ ...current, password: "" })); setState((current) => ({ ...current, error: "" })); }} />
        <PasswordField label="Confirm password" visibilityLabel="confirmed password" name="confirmPassword" error={fieldErrors.confirmPassword} autoComplete="new-password" required value={form.confirmPassword} onChange={(e) => { setForm((current) => ({ ...current, confirmPassword: e.target.value })); setFieldErrors((current) => ({ ...current, confirmPassword: "" })); setState((current) => ({ ...current, error: "" })); }} />
        <p className="field-hint">Use at least 8 characters, including a letter and a number.</p>
        <label className="consent-field"><input type="checkbox" name="termsAccepted" data-label="Terms acceptance" aria-invalid={Boolean(fieldErrors.termsAccepted)} aria-describedby={fieldErrors.termsAccepted ? "termsAccepted-error" : undefined} required checked={form.termsAccepted} onChange={(event) => { setForm((current) => ({ ...current, termsAccepted: event.target.checked })); setFieldErrors((current) => ({ ...current, termsAccepted: "" })); setState((current) => ({ ...current, error: "" })); }} /><span>I agree to the <Link to="/terms">Terms of Service</Link> and <Link to="/privacy">Privacy Policy</Link>.</span><FieldError id="termsAccepted-error" error={fieldErrors.termsAccepted} /></label>
        <button type="submit" className="button button-primary" disabled={state.loading}>
          {state.loading ? <InlineLoading label="Creating account..." /> : "Create account"}
        </button>
      </form>
      <p className="auth-foot">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </AuthFrame>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({
    loading: false,
    message: "",
    error: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const submit = async (event) => {
    event.preventDefault();
    const errors = validateForm(event.currentTarget);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setState((current) => ({ ...current, loading: false, error: "Please correct the highlighted fields.", message: "" }));
      return;
    }
    setFieldErrors({});
    setState({ loading: true, message: "", error: "" });
    try {
      const data = unwrap(
        await api.post("/api/auth/forgot-password", { email }),
      );
      setState({ loading: false, message: data.message, error: "" });
    } catch (error) {
      setState({ loading: false, message: "", error: apiError(error) });
    }
  };
  return (
    <AuthFrame eyebrow="ACCOUNT RECOVERY" title="Find your way back">
      <Notice type="success">{state.message}</Notice>
      <FormErrorSummary errors={fieldErrors} message={state.error} />
      <form noValidate onSubmit={submit} className="form-stack">
        <Field
          label="Email address"
          name="email"
          error={fieldErrors.email}
          type="email"
          required
          value={email}
          onChange={(e) => { setEmail(e.target.value); setFieldErrors((current) => ({ ...current, email: "" })); setState((current) => ({ ...current, error: "" })); }}
        />
        <button type="submit" className="button button-primary" disabled={state.loading}>
          {state.loading ? <InlineLoading label="Sending..." /> : "Send reset link"}
        </button>
      </form>
      <p className="auth-foot">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthFrame>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ newPassword: "", confirm: "" });
  const [state, setState] = useState({
    loading: false,
    message: "",
    error: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const submit = async (event) => {
    event.preventDefault();
    const extraErrors = {};
    if (form.newPassword.length < 8 || !/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword))
      extraErrors.newPassword = "Use at least 8 characters, including a letter and a number.";
    if (form.newPassword !== form.confirm)
      extraErrors.confirm = "Passwords do not match.";
    const errors = validateForm(event.currentTarget, extraErrors);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setState((current) => ({ ...current, loading: false, error: "Please correct the highlighted fields.", message: "" }));
      return;
    }
    setFieldErrors({});
    setState({ loading: true, message: "", error: "" });
    try {
      const data = unwrap(
        await api.post("/api/auth/reset-password", {
          token,
          newPassword: form.newPassword,
        }),
      );
      setState({ loading: false, message: data.message, error: "" });
      setTimeout(() => navigate("/login"), 1300);
    } catch (error) {
      setState({ loading: false, message: "", error: apiError(error) });
    }
  };
  return (
    <AuthFrame eyebrow="NEW PASSWORD" title="Set a fresh password">
      <Notice type="success">{state.message}</Notice>
      <FormErrorSummary errors={fieldErrors} message={state.error} />
      <form noValidate onSubmit={submit} className="form-stack">
        <PasswordField label="New password" name="newPassword" error={fieldErrors.newPassword} autoComplete="new-password" minLength="8" pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" data-error-message="Use at least 8 characters, including a letter and a number." required value={form.newPassword} onChange={(e) => { setForm((current) => ({ ...current, newPassword: e.target.value })); setFieldErrors((current) => ({ ...current, newPassword: "" })); setState((current) => ({ ...current, error: "" })); }} />
        <p className="field-hint">Use at least 8 characters, including a letter and a number.</p>
        <PasswordField label="Confirm password" name="confirm" error={fieldErrors.confirm} autoComplete="new-password" minLength="8" required value={form.confirm} onChange={(e) => { setForm((current) => ({ ...current, confirm: e.target.value })); setFieldErrors((current) => ({ ...current, confirm: "" })); setState((current) => ({ ...current, error: "" })); }} />
        <button type="submit" className="button button-primary" disabled={state.loading}>
          {state.loading ? <InlineLoading label="Resetting password..." /> : "Reset password"}
        </button>
      </form>
    </AuthFrame>
  );
}
