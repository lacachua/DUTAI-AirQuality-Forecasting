export function MiniCard({ icon, tone = "sky", label, value, subtitle = null }) {
  const badgeClass =
    tone === "mint"
      ? "aq-icon-badge aq-icon-badge--soft aq-icon-badge--mint"
      : "aq-icon-badge aq-icon-badge--soft";

  return (
    <article className="aq-mini-card">
      <span className={badgeClass}>{icon}</span>
      <div className="aq-mini-card__body">
        <p className="aq-mini-card__label">{label}</p>
        <p className="aq-mini-card__value">{value}</p>
        {subtitle ? <p className="aq-mini-card__sub">{subtitle}</p> : null}
      </div>
    </article>
  );
}
