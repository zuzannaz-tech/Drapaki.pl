import { useMemo, useState } from 'react';
import { recommend } from '../../lib/recommend';
import { validate } from '../../lib/validation';
import { useStore } from '../../state/store';

export function useValidation() {
  const config = useStore((s) => s.config);
  const profile = useStore((s) => s.profile);
  return useMemo(() => validate(config, recommend(profile)), [config, profile]);
}

export function ValidationView({ compact = false }: { compact?: boolean }) {
  const v = useValidation();
  const select = useStore((s) => s.select);
  const [showInfo, setShowInfo] = useState(false);
  const list = v.issues.filter((i) => showInfo || i.severity !== 'info');
  return (
    <div className="validation">
      <div className="section__t">
        <span>Walidacja konstrukcji</span>
        <button className="btn btn--sm btn--ghost" onClick={() => setShowInfo((s) => !s)}>
          {showInfo ? 'Ukryj info' : 'Pokaż info'}
        </button>
      </div>
      <div className="score">
        <span className="faint" style={{ fontSize: 11 }}>
          Zgodność z regułami
        </span>
        <div className="score__bar">
          <span style={{ width: `${v.score}%`, background: v.errors ? 'var(--err)' : v.warnings ? 'var(--warn)' : 'var(--ok)' }} />
        </div>
        <b style={{ fontSize: 12 }}>
          {v.errors} błędów · {v.warnings} uwag
        </b>
      </div>
      {(compact ? list.slice(0, 6) : list).map((i, n) => (
        <button key={n} className={`issue ${i.severity}`} onClick={() => i.elementId && select(i.elementId)}>
          <span>{i.message}</span>
        </button>
      ))}
      {list.length === 0 && <p className="faint" style={{ fontSize: 12 }}>Brak błędów i uwag w kontroli heurystycznej.</p>}
    </div>
  );
}
