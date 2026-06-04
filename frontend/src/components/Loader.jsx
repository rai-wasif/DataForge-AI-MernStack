export default function Loader({ label = "Loading" }) {
  return (
    <div className="loader">
      <span className="loader__bar" />
      <span>{label}</span>
    </div>
  );
}
