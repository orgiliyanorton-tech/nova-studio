import { Sparkles } from 'lucide-react';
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
      <span>{toast}</span>
    </div>
  );
}
