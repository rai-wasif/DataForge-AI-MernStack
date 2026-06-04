export default function StatCard({ label, value, helper, tone = "neutral", icon: Icon }) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="stat-card__header">
        <span>{label}</span>
        {Icon ? <Icon size={18} aria-hidden="true" /> : null}
      </div>
      <strong>{value}</strong>
      {helper ? <small>{helper}</small> : null}
    </div>
  );
}
