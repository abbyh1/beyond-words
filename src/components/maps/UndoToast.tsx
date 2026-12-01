import { useEffect } from 'react';

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDone: () => void;
  /** How long the toast stays, in ms. Long enough to reach with a keyboard. */
  duration?: number;
}

export default function UndoToast({ message, onUndo, onDone, duration = 7000 }: UndoToastProps) {
  useEffect(() => {
    const t = setTimeout(onDone, duration);
    return () => clearTimeout(t);
  }, [message, onDone, duration]);

  return (
    <div className="bw-toast bw-undo-toast" role="status">
      <span>{message}</span>
      <button type="button" className="bw-undo-toast__btn" onClick={() => { onUndo(); onDone(); }}>Undo</button>
    </div>
  );
}
