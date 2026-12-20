import type Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, useSyncExternalStore, type ComponentProps } from 'react';
import { Dialog, dialogActionStyle, waitsForDismiss } from './Dialog';
import { Button } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmText: string;
  cancelText?: string;
  /** Ação perigosa (excluir, sair): ícone de aviso em vermelho (os botões seguem na cor da marca). */
  destructive?: boolean;
  icon?: IconName;
  /** Se for assíncrona, o botão mostra carregamento e o diálogo só fecha ao terminar. */
  onConfirm?: () => void | Promise<void>;
  /**
   * Roda depois que o diálogo confirmado sai da tela. Use para abrir outro modal ou fechar o modal
   * onde o diálogo está: no iPhone, um modal não abre enquanto outro ainda está saindo.
   */
  afterConfirm?: () => void;
};

// ------------------------------------------------------------------ store
// Fora do React para poder ser chamado de qualquer handler, como o toast.

let current: ConfirmOptions | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * Pede confirmação antes de uma ação.
 *
 *   confirm({ title: 'Excluir receita', message: '...', confirmText: 'Excluir', destructive: true, onConfirm: async () => {...} })
 *
 * Aparece por cima das telas, mas não de um modal aberto (no iPhone): dentro de um modal, use `ConfirmDialog`.
 */
export function confirm(options: ConfirmOptions) {
  // Cópia: cada pedido é um diálogo novo, mesmo com as mesmas opções.
  current = { ...options };
  emit();
}

// ------------------------------------------------------------------- view

function ConfirmCard({
  options,
  visible,
  onClose,
  onDismiss,
}: {
  options: ConfirmOptions;
  visible: boolean;
  onClose: (confirmed: boolean) => void;
  onDismiss: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const cancel = () => {
    if (!busy && visible) onClose(false);
  };

  const accept = async () => {
    setBusy(true);
    let confirmed = false;
    try {
      await options.onConfirm?.();
      confirmed = true;
    } finally {
      onClose(confirmed);
    }
  };

  return (
    <Dialog
      visible={visible}
      icon={options.icon ?? (options.destructive ? 'warning-outline' : 'help-circle-outline')}
      destructive={options.destructive}
      title={options.title}
      message={options.message}
      cancelLabel={options.cancelText}
      onCancel={cancel}
      onDismiss={onDismiss}
      actions={
        <>
          {/* Mesma dupla da aba Semana: cancelar com contorno, confirmar cheio na cor da marca. */}
          <Button title={options.cancelText ?? 'Cancelar'} variant="secondary" onPress={cancel} disabled={busy} style={dialogActionStyle} />
          <Button title={options.confirmText} variant="primary" onPress={accept} loading={busy} style={dialogActionStyle} />
        </>
      }
    />
  );
}

/**
 * Diálogo de confirmação controlado: aberto enquanto `options` não for null; `onClose` ao cancelar ou
 * confirmar. Renderize dentro do modal onde a pergunta é feita (no iPhone, um modal só aparece por cima
 * de outro se estiver dentro dele). Depois de fechado, continua montado (invisível) até sair da tela,
 * para rodar `afterConfirm` só então.
 */
export function ConfirmDialog({ options, onClose }: { options: ConfirmOptions | null; onClose: () => void }) {
  const [shown, setShown] = useState<{ options: ConfirmOptions; key: number } | null>(null);
  // Cada pedido é um cartão novo (animação de entrada e carregamento do zero).
  if (options && shown?.options !== options) setShown((s) => ({ options, key: (s?.key ?? 0) + 1 }));
  /** Diálogo confirmado, esperando sair da tela para rodar `afterConfirm`. */
  const confirmed = useRef<ConfirmOptions | null>(null);

  if (!shown) return null;
  const hidden = () => {
    const after = confirmed.current === shown.options ? shown.options.afterConfirm : undefined;
    confirmed.current = null;
    setShown((s) => (s?.key === shown.key ? null : s));
    after?.();
  };
  return (
    <ConfirmCard
      key={shown.key}
      options={shown.options}
      visible={options === shown.options}
      onClose={(ok) => {
        if (ok) confirmed.current = shown.options;
        onClose();
        if (!waitsForDismiss) hidden();
      }}
      onDismiss={hidden}
    />
  );
}

function closeCurrent() {
  current = null;
  emit();
}

/** Renderiza o diálogo de `confirm()`. Colocar uma vez, no layout raiz. */
export function ConfirmHost() {
  const options = useSyncExternalStore(subscribe, () => current, () => current);
  return <ConfirmDialog options={options} onClose={closeCurrent} />;
}
