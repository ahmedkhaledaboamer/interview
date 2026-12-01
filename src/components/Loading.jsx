import { useApp } from '../hooks/useApp.jsx';
import { btn } from './buttonStyles.js';

/** Placeholder while lazy content loads; shows a retry button if loading failed. */
export default function Loading({ error, onRetry, className = '' }) {
  const { t } = useApp();
  if (error) {
    return (
      <div role="alert" className={`rounded-3xl border border-line bg-card p-8 text-center ${className}`}>
        <p className="text-muted">{t('common.loadError')}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className={btn('primary', 'md', 'mt-4')}>
            {t('common.retry')}
          </button>
        )}
      </div>
    );
  }
  return (
    <p role="status" className={`rounded-3xl border border-line bg-card p-8 text-muted motion-safe:animate-pulse ${className}`}>
      {t('common.loading')}
    </p>
  );
}
