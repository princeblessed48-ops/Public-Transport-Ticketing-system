import { useState } from "react";
import { FieldError } from "./FormFeedback";

export default function PasswordField({ label, name, value, onChange, error, visibilityLabel = label.toLowerCase(), autoComplete = "current-password", ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const id = `password-${name}`;
  const errorId = `${id}-error`;

  return (
    <label className="field">
      <span>{label}</span>
      <div className="password-input">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
        <button
          type="button"
          className="password-visibility-toggle"
          aria-label={visible ? `Hide ${visibilityLabel}` : `Show ${visibilityLabel}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      <FieldError id={errorId} error={error} />
    </label>
  );
}