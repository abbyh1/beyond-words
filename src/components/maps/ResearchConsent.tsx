import { useId, useState } from 'react';
import { clearLog, exportLog, hasConsent, setConsent } from '../../maps/logging';

/** Shown only when the researchLogging flag is on. Nothing is logged until the person opts in. */
export default function ResearchConsent() {
  const [on, setOn] = useState(hasConsent());
  const id = useId();

  const download = () => {
    const blob = new Blob([exportLog()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'beyond-words-research-events.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <details className="bw-research">
      <summary>Research study settings</summary>
      <label className="bw-check" htmlFor={id}>
        <input id={id} type="checkbox" checked={on} onChange={(e) => { setConsent(e.target.checked); setOn(e.target.checked); }} />
        Record which AI prompts I see and use, for the research team
      </label>
      <p className="bw-panel__note">
        Only events and ids are kept (e.g. “question shown”, “saved”), never your words. They stay in this browser until you export them.
      </p>
      <div className="bw-row">
        <button type="button" className="bw-btn" onClick={download}>Export events</button>
        <button type="button" className="bw-btn bw-btn--text" onClick={clearLog}>Clear events</button>
      </div>
    </details>
  );
}
