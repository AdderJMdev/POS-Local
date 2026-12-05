import { useRef, useState } from 'react';

export function useConfirmDialog() {
  const resolverRef = useRef(null);
  const [options, setOptions] = useState(null);

  const confirm = (opts) => new Promise((resolve) => {
    resolverRef.current = resolve;
    setOptions({
      title: 'Confirmar acción',
      message: '',
      confirmLabel: 'Aceptar',
      cancelLabel: 'Cancelar',
      tone: 'warning',
      ...opts,
    });
  });

  const close = (result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setOptions(null);
    if (resolve) resolve(result);
  };

  return {
    confirm,
    dialogProps: {
      open: !!options,
      ...(options || {}),
      onConfirm: () => close(true),
      onCancel: () => close(false),
    },
  };
}
