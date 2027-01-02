export const validateForm = (form, extraErrors = {}) => {
  const errors = { ...extraErrors };
  for (const field of Array.from(form.elements)) {
    if (!field.name || field.disabled || !field.willValidate || field.validity.valid) continue;
    const label = field.dataset.label
      || field.labels?.[0]?.querySelector("span")?.textContent?.trim()
      || field.getAttribute("aria-label")
      || "This field";
    let message = `${label} is invalid.`;
    if (field.validity.valueMissing) message = `${label} is required.`;
    else if (field.validity.typeMismatch && field.type === "email") message = "Enter a valid email address.";
    else if (field.validity.patternMismatch) message = field.dataset.errorMessage || `${label} does not match the required format.`;
    else if (field.validity.tooShort) message = `${label} must be at least ${field.minLength} characters.`;
    else if (field.validity.rangeUnderflow) message = `${label} must be at least ${field.min}.`;
    else if (field.validity.badInput) message = `Enter a valid ${label.toLowerCase()}.`;
    errors[field.name] = message;
  }
  return errors;
};

export function FormErrorSummary({ errors = {}, message = "" }) {
  const entries = Object.entries(errors).filter(([, error]) => Boolean(error));
  if (!message && !entries.length) return null;
  return (
    <div className="form-error-summary" role="alert" aria-live="assertive" tabIndex="-1">
      <strong>{message || "Please check the highlighted fields."}</strong>
      {entries.length > 0 && <ul>{entries.map(([key, error]) => <li key={key}>{error}</li>)}</ul>}
    </div>
  );
}

export function FieldError({ id, error }) {
  if (!error) return null;
  return <span className="field-error" id={id}>{error}</span>;
}