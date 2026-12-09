export default function Alert({ msg, onClose }) {
  if (!msg) return null;
  return (
    <div className={`alert alert-${msg.type}`} role="alert">
      <span>{msg.text}</span>
      {onClose && <button className="alert-x" onClick={onClose} aria-label="Dismiss">×</button>}
    </div>
  );
}