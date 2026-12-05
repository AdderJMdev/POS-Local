import { Undo2, Redo2 } from 'lucide-react';

export default function UndoRedoToolbar({ history, onUndo, onRedo, label = (status) => status }) {
  const lastUndo = history.undo[history.undo.length - 1];
  const lastRedo = history.redo[history.redo.length - 1];

  return (
    <div className="list-toolbar">
      <button
        type="button"
        className="btn secondary small"
        onClick={onUndo}
        disabled={!lastUndo}
        title={lastUndo ? `Deshacer: Pedido #${lastUndo.orderId} → ${label(lastUndo.from)}` : 'No hay cambios para deshacer'}
      >
        <Undo2 size={15} aria-hidden="true" />Deshacer
      </button>
      <button
        type="button"
        className="btn secondary small"
        onClick={onRedo}
        disabled={!lastRedo}
        title={lastRedo ? `Rehacer: Pedido #${lastRedo.orderId} → ${label(lastRedo.to)}` : 'No hay cambios para rehacer'}
      >
        <Redo2 size={15} aria-hidden="true" />Rehacer
      </button>
    </div>
  );
}
