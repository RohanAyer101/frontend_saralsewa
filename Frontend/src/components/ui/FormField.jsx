export default function FormField({ label, htmlFor, error, hint, required, children, className = '' }) {
  return (
    <div className={`form-group ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="form-label">
          {label} {required ? <span className="text-red-500">*</span> : null}
        </label>
      )}
      {children}
      {hint && !error && <div className="form-hint">{hint}</div>}
      {error && (
        <div className="field-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
