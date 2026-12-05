import { useState } from 'react';
import { api } from '../api/client.js';

const CONFIRM_STATUSES = ['delivered', 'paid', 'cancelled'];

export function useOrderStatusHistory(load, setErr, confirm) {
  const [history, setHistory] = useState({ undo: [], redo: [] });

  const askConfirmation = async (orderId, status) => {
    if (!confirm || !CONFIRM_STATUSES.includes(status)) return true;
    const isCancel = status === 'cancelled';
    const isDelivered = status === 'delivered';
    const title = isCancel ? 'Cancelar pedido' : isDelivered ? 'Confirmar entrega' : 'Confirmar pago';
    const message = isCancel
      ? `El pedido #${orderId} pasará a estado cancelado. Pulsa Aceptar para confirmar o Cancelar para volver.`
      : isDelivered
        ? `El pedido #${orderId} se marcará como entregado. Pulsa Aceptar para confirmar o Cancelar para volver.`
        : `El pedido #${orderId} se registrará como pagado. Pulsa Aceptar para confirmar o Cancelar para volver.`;
    return confirm({
      title,
      message,
      confirmLabel: 'Aceptar',
      cancelLabel: 'Cancelar',
      tone: isCancel ? 'danger' : 'warning',
    });
  };

  const setStatus = async (order, status) => {
    if (!order || order.status === status) return;
    try {
      setErr('');
      if (!(await askConfirmation(order.id, status))) return;
      await api.patch(`/api/orders/${order.id}/status`, { status });
      setHistory(h => ({
        undo: [...h.undo, { orderId: order.id, from: order.status, to: status }],
        redo: [],
      }));
      await load();
    } catch (e) { setErr(e.message); }
  };

  const undoStatus = async () => {
    const entry = history.undo[history.undo.length - 1];
    if (!entry) return;
    try {
      setErr('');
      if (!(await askConfirmation(entry.orderId, entry.from))) return;
      await api.patch(`/api/orders/${entry.orderId}/status`, { status: entry.from });
      setHistory(h => ({
        undo: h.undo.slice(0, -1),
        redo: [...h.redo, entry],
      }));
      await load();
    } catch (e) { setErr(e.message); }
  };

  const redoStatus = async () => {
    const entry = history.redo[history.redo.length - 1];
    if (!entry) return;
    try {
      setErr('');
      if (!(await askConfirmation(entry.orderId, entry.to))) return;
      await api.patch(`/api/orders/${entry.orderId}/status`, { status: entry.to });
      setHistory(h => ({
        undo: [...h.undo, entry],
        redo: h.redo.slice(0, -1),
      }));
      await load();
    } catch (e) { setErr(e.message); }
  };

  return { history, setStatus, undoStatus, redoStatus };
}
