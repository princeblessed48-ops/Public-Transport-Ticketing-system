import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { apiError, unwrap } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import Notice from "../../components/common/Notice";
import { InlineLoading, LoadingState } from "../../components/common/PageStates";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import PasswordField from "../../components/common/PasswordField";
import { FieldError, FormErrorSummary, validateForm } from "../../components/common/FormFeedback";

const initialPassword = { currentPassword: "", newPassword: "", confirmPassword: "" };
const passwordValid = (value) => value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);

export default function Profile() {
  const { login, updateUser, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [password, setPassword] = useState(initialPassword);
  const [deleteForm, setDeleteForm] = useState({ currentPassword: "", confirmation: "" });
  const [nameErrors, setNameErrors] = useState({});
  const [passwordErrors, setPasswordErrors] = useState({});
  const [deleteErrors, setDeleteErrors] = useState({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [state, setState] = useState({ loading: true, savingName: false, savingPassword: false, exporting: false, deleting: false, error: "", success: "" });

  useEffect(() => {
    api.get("/api/auth/me")
      .then((response) => {
        const user = unwrap(response).data;
        setName(user.name);
        updateUser(user);
      })
      .catch((error) => setState((current) => ({ ...current, error: apiError(error) })))
      .finally(() => setState((current) => ({ ...current, loading: false })));
  }, []);

  const saveName = async (event) => {
    event.preventDefault();
    const errors = validateForm(event.currentTarget, name.trim().length < 2 || name.trim().length > 100 ? { name: "Enter a name between 2 and 100 characters." } : {});
    if (Object.keys(errors).length) {
      setNameErrors(errors);
      setState((current) => ({ ...current, error: "Please correct the highlighted fields.", success: "" }));
      return;
    }
    setNameErrors({});
    setState((current) => ({ ...current, savingName: true, error: "", success: "" }));
    try {
      const user = unwrap(await api.patch("/api/auth/me", { name })).data;
      updateUser(user);
      setState((current) => ({ ...current, savingName: false, success: "Profile updated." }));
    } catch (error) {
      setState((current) => ({ ...current, savingName: false, error: apiError(error) }));
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    const extraErrors = {};
    if (!passwordValid(password.newPassword)) extraErrors.newPassword = "Use at least 8 characters, including a letter and a number.";
    if (password.newPassword !== password.confirmPassword) extraErrors.confirmPassword = "New passwords do not match.";
    const errors = validateForm(event.currentTarget, extraErrors);
    if (Object.keys(errors).length) {
      setPasswordErrors(errors);
      setState((current) => ({ ...current, error: "Please correct the highlighted fields.", success: "" }));
      return;
    }
    setPasswordErrors({});
    setState((current) => ({ ...current, savingPassword: true, error: "", success: "" }));
    try {
      const response = unwrap(await api.post("/api/auth/change-password", { currentPassword: password.currentPassword, newPassword: password.newPassword }));
      login(response.data);
      setPassword(initialPassword);
      setState((current) => ({ ...current, savingPassword: false, success: response.message }));
    } catch (error) {
      setState((current) => ({ ...current, savingPassword: false, error: apiError(error) }));
    }
  };

  const exportData = async () => {
    setState((current) => ({ ...current, exporting: true, error: "", success: "" }));
    try {
      const response = await api.get("/api/auth/me/export");
      const file = new Blob([JSON.stringify(response.data.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "routely-account-data.json";
      link.click();
      URL.revokeObjectURL(url);
      setState((current) => ({ ...current, exporting: false, success: "Your account data export has been downloaded." }));
    } catch (error) {
      setState((current) => ({ ...current, exporting: false, error: apiError(error) }));
    }
  };

  const requestDeleteAccount = (event) => {
    event.preventDefault();
    const errors = validateForm(event.currentTarget, deleteForm.confirmation !== "DELETE" ? { confirmation: "Type DELETE exactly to confirm account deletion." } : {});
    if (Object.keys(errors).length) {
      setDeleteErrors(errors);
      setState((current) => ({ ...current, error: "Please correct the highlighted fields.", success: "" }));
      return;
    }
    setDeleteErrors({});
    setState((current) => ({ ...current, error: "", success: "" }));
    setConfirmDeleteOpen(true);
  };

  const deleteAccount = async () => {
    setState((current) => ({ ...current, deleting: true, error: "", success: "" }));
    try {
      const response = unwrap(await api.delete("/api/auth/me", { data: deleteForm }));
      logout();
      navigate("/", { replace: true, state: { notice: response.message } });
      return true;
    } catch (error) {
      setState((current) => ({ ...current, deleting: false, error: apiError(error) }));
      return false;
    }
  };

  if (state.loading) return <main className="page-shell"><LoadingState label="Loading your profile..." /></main>;

  return (
    <main className="page-shell narrow profile-page">
      <div className="page-title"><div><p className="eyebrow">ACCOUNT SETTINGS</p><h1>Your profile</h1></div></div>
      <Notice type="success">{state.success}</Notice><Notice>{state.error}</Notice>
      <section className="profile-section">
        <h2>Personal details</h2>
        <form className="admin-form" noValidate onSubmit={saveName}>
          <FormErrorSummary errors={nameErrors} />
          <label className="field"><span>Full name</span><input name="name" aria-invalid={Boolean(nameErrors.name)} aria-describedby={nameErrors.name ? "profile-name-error" : undefined} required minLength="2" maxLength="100" value={name} onChange={(event) => { setName(event.target.value); setNameErrors((current) => ({ ...current, name: "" })); setState((current) => ({ ...current, error: "" })); }} /><FieldError id="profile-name-error" error={nameErrors.name} /></label>
          <button type="submit" className="button button-primary" disabled={state.savingName}>{state.savingName ? <InlineLoading label="Saving name..." /> : "Save name"}</button>
        </form>
      </section>
      <section className="profile-section">
        <h2>Account data</h2>
        <p>Download a JSON copy of your profile, tickets, bookings, and payment references.</p>
        <button type="button" className="button button-quiet" disabled={state.exporting} onClick={exportData}>{state.exporting ? <InlineLoading label="Preparing export..." /> : "Download my data"}</button>
      </section>
      <section className="profile-section profile-danger-zone">
        <h2>Delete my account</h2>
        <p>This anonymises your account and revokes existing sessions. Ticket and payment records may remain pseudonymised for accounting and refund follow-up.</p>
        <form className="admin-form" noValidate onSubmit={requestDeleteAccount}>
          <FormErrorSummary errors={deleteErrors} />
          <PasswordField label="Current password" name="delete-current-password" error={deleteErrors.currentPassword} required value={deleteForm.currentPassword} onChange={(event) => { setDeleteForm((current) => ({ ...current, currentPassword: event.target.value })); setDeleteErrors((current) => ({ ...current, currentPassword: "" })); setState((current) => ({ ...current, error: "" })); }} />
          <label className="field"><span>Type DELETE to confirm</span><input name="confirmation" data-label="Confirmation" data-error-message="Type DELETE exactly to confirm account deletion." aria-invalid={Boolean(deleteErrors.confirmation)} aria-describedby={deleteErrors.confirmation ? "delete-confirmation-error" : undefined} required pattern="DELETE" value={deleteForm.confirmation} onChange={(event) => { setDeleteForm((current) => ({ ...current, confirmation: event.target.value })); setDeleteErrors((current) => ({ ...current, confirmation: "" })); setState((current) => ({ ...current, error: "" })); }} /><FieldError id="delete-confirmation-error" error={deleteErrors.confirmation} /></label>
          <button type="submit" className="button button-danger" disabled={state.deleting}>{state.deleting ? <InlineLoading label="Deleting account..." /> : "Delete my account"}</button>
        </form>
        <ConfirmDialog open={confirmDeleteOpen} title="Delete your account?" description="This anonymizes your profile and revokes existing sessions. Ticket and payment records may remain pseudonymized for accounting and refund follow-up." confirmLabel="Delete account" error={state.error && state.deleting === false ? state.error : ""} onCancel={() => setConfirmDeleteOpen(false)} onConfirm={deleteAccount} />
      </section>
      <section className="profile-section">
        <h2>Change password</h2>
        <form className="admin-form" noValidate onSubmit={savePassword}>
          <FormErrorSummary errors={passwordErrors} />
          <PasswordField label="Current password" name="profile-current-password" error={passwordErrors.currentPassword} required value={password.currentPassword} onChange={(event) => { setPassword((current) => ({ ...current, currentPassword: event.target.value })); setPasswordErrors((current) => ({ ...current, currentPassword: "" })); setState((current) => ({ ...current, error: "" })); }} />
          <PasswordField label="New password" name="profile-new-password" error={passwordErrors.newPassword} autoComplete="new-password" minLength="8" pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" data-error-message="Use at least 8 characters, including a letter and a number." required value={password.newPassword} onChange={(event) => { setPassword((current) => ({ ...current, newPassword: event.target.value })); setPasswordErrors((current) => ({ ...current, newPassword: "" })); setState((current) => ({ ...current, error: "" })); }} />
          <p className="field-hint">Use at least 8 characters, including a letter and a number.</p>
          <PasswordField label="Confirm new password" name="profile-confirm-password" error={passwordErrors.confirmPassword} autoComplete="new-password" required value={password.confirmPassword} onChange={(event) => { setPassword((current) => ({ ...current, confirmPassword: event.target.value })); setPasswordErrors((current) => ({ ...current, confirmPassword: "" })); setState((current) => ({ ...current, error: "" })); }} />
          <button type="submit" className="button button-primary" disabled={state.savingPassword}>{state.savingPassword ? <InlineLoading label="Changing password..." /> : "Change password"}</button>
        </form>
      </section>
    </main>
  );
}
