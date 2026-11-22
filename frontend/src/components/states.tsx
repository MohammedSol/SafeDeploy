export function LoadingState({ message = "Chargement en cours…" }: { message?: string }) {
  return <p role="status" className="state-box">{message}</p>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-box state-error">
      <p role="alert">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="secondary-action">Réessayer</button>}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <p className="state-box">{message}</p>;
}
