// Rings that spread, like the logo.
export function Loading({ text = 'Loading…' }) {
  return (
    <div className="loading" role="status">
      <span className="rings" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {text}
    </div>
  );
}
