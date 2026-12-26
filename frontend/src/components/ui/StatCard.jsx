export function StatCard({
  variant = "default",
  label,
  value,
  unit,
  badge = null,
  meta = null,
  children = null,
  footer = null,
}) {
  const isHero = variant === "hero";

  return (
    <article className={`aq-info-card ${isHero ? "aq-info-card--hero" : ""}`}>
      <div>
        <div className="aq-info-card__top">
          <p className="aq-info-card__label">{label}</p>
          {badge}
        </div>
        <div className="aq-info-card__value-row">
          <p className="aq-info-card__value">{value}</p>
          {unit ? <span className="aq-info-card__unit">{unit}</span> : null}
        </div>
        {meta ? <p className="aq-info-card__meta">{meta}</p> : null}
        {children}
      </div>
      {footer ? <div className="aq-info-card__footer">{footer}</div> : null}
    </article>
  );
}
