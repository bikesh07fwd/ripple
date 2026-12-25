// Shows an ApiError and its details. Shows nothing when there is no error.
export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;

  return (
    <div className="message message-error" role="alert">
      <strong>{error.message}</strong>
      {error.details?.length > 0 && (
        <ul>
          {error.details.map((detail) => (
            <li key={detail.field + detail.message}>{detail.message}</li>
          ))}
        </ul>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
