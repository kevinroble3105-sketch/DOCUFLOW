const STEPS = ['Pending', 'Approved', 'Processing', 'Ready for Release', 'Completed'];

export default function StatusTracker({ status }) {
  if (status === 'Rejected') {
    return <div className="tracker-rejected">✕ This request was rejected.</div>;
  }
  const current = STEPS.indexOf(status);
  return (
    <ol className="tracker">
      {STEPS.map((s, i) => (
        <li key={s} className={i < current ? 'done' : i === current ? 'current' : ''}>
          <span className="dot">{i < current || status === 'Completed' ? '✓' : i + 1}</span>
          <span className="label">{s}</span>
        </li>
      ))}
    </ol>
  );
}