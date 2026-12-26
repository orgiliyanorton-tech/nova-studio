import { Sparkles, X } from 'lucide-react';
import { useStudio } from '../store/useStudio';

export function Toast() {
  const toast = useStudio((state) => state.toast);
  if (!toast) {
    return null;
  }
  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast-icon">
        <Sparkles size={15} />
      </span>
      <span className="toast-message">{toast}</span>
      <button
        type="button"
        className="toast-dismiss"
        onClick={() => useStudio.setState({ toast: null })}
        aria-label="Dismiss notification"
      >
        <X size={13} />
      </button>
    </div>
  );
}
