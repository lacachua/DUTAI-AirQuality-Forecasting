import { IconAlertCircle } from "./Icons.jsx";

export function StateBox({
  variant = "empty",
  title,
  description,
  action = null,
}) {
  const isError = variant === "error";
  const isLoading = variant === "loading";

  return (
    <div
      className={`aq-state-box ${isError ? "aq-state-box--error" : ""}`}
      role={isError ? "alert" : "status"}
      aria-live="polite"
    >
      {isLoading ? <span className="aq-spinner" aria-hidden="true" /> : null}
      {isError ? <IconAlertCircle size={24} /> : null}
      {title ? <p className="aq-state-box__title">{title}</p> : null}
      {description ? <p className="aq-state-box__desc">{description}</p> : null}
      {action ? <div>{action}</div> : null}
    </div>
  );
}
