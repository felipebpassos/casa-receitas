'use dom';

/**
 * Editor de texto rico (DOM component): no celular roda numa WebView, na web é um componente comum.
 * Só a área de texto: a barra de formatação é nativa (em `RichTextField`, que também cuida da altura
 * e da borda) e manda os comandos por `ref.run(...)`.
 * O HTML gerado é normalizado em `sanitizeRichText` ao salvar.
 */
import { IS_DOM, useDOMImperativeHandle, type DOMProps } from 'expo/dom';
import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { NO_ACTIVE, type RichTextActive, type RichTextCommand, type RichTextEditorHandle } from './richTextCommands';
import { colors } from './theme';

type Props = {
  ref?: Ref<RichTextEditorHandle>;
  initialHtml: string;
  placeholder?: string;
  invalid?: boolean;
  onChange: (html: string) => Promise<void> | void;
  /** Altura do conteúdo, para a WebView acompanhar. */
  onHeight?: (height: number) => Promise<void> | void;
  /** Estado dos botões de formatação na posição do cursor. */
  onActive?: (active: RichTextActive) => Promise<void> | void;
  onFocusChange?: (focused: boolean) => Promise<void> | void;
  dom?: DOMProps;
};

export default function RichTextEditor({ ref, initialHtml, placeholder, invalid, onChange, onHeight, onActive, onFocusChange }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const loaded = useRef(false);
  const lastActive = useRef('');
  const [empty, setEmpty] = useState(!initialHtml);

  // Conteúdo inicial só uma vez: depois o DOM é a fonte da verdade (senão o cursor pula).
  useEffect(() => {
    const el = editorRef.current;
    if (!el || loaded.current) return;
    loaded.current = true;
    el.innerHTML = initialHtml;
    setEmpty(isEmpty(el));
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      // navegador sem suporte: segue com <div>, que também é aceito
    }
  }, [initialHtml]);

  // Dentro da WebView, o documento é só o editor.
  useEffect(() => {
    if (!IS_DOM) return;
    document.body.style.margin = '0';
    document.body.style.background = 'transparent';
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !onHeight || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => onHeight(Math.ceil(root.getBoundingClientRect().height)));
    observer.observe(root);
    return () => observer.disconnect();
  }, [onHeight]);

  /** Avisa o estado dos botões só quando muda (cada aviso atravessa a ponte com o nativo). */
  const reportActive = () => {
    const next = readActive();
    const key = JSON.stringify(next);
    if (key === lastActive.current) return;
    lastActive.current = key;
    onActive?.(next);
  };

  const emit = () => {
    const el = editorRef.current;
    if (!el) return;
    setEmpty(isEmpty(el));
    onChange(el.innerHTML);
  };

  // Versões atuais para os ouvintes registrados uma vez só (seleção e handle).
  const latest = useRef({ emit, reportActive });
  useEffect(() => {
    latest.current = { emit, reportActive };
  });

  // Acompanha a seleção: guarda a posição do cursor e o estado dos botões.
  useEffect(() => {
    const onSelection = () => {
      const el = editorRef.current;
      const sel = document.getSelection();
      if (!el || !sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return;
      savedRange.current = sel.getRangeAt(0).cloneRange();
      latest.current.reportActive();
    };
    document.addEventListener('selectionchange', onSelection);
    return () => document.removeEventListener('selectionchange', onSelection);
  }, []);

  useDOMImperativeHandle(
    ref ?? null,
    () => ({
      run: (command: unknown) => {
        const el = editorRef.current;
        if (!el || typeof command !== 'string' || !(command in NO_ACTIVE)) return;
        // Tocar na barra (fora da WebView) pode ter tirado o foco: volta para onde o cursor estava.
        if (document.activeElement !== el) {
          el.focus();
          const sel = document.getSelection();
          if (sel && savedRange.current) {
            sel.removeAllRanges();
            sel.addRange(savedRange.current);
          }
        }
        document.execCommand(command, false);
        latest.current.reportActive();
        latest.current.emit();
      },
    }),
    [],
  );

  return (
    <div ref={rootRef} style={{ ...css.box, backgroundColor: invalid ? '#FFF8F6' : colors.card }}>
      <style>{EDITOR_CSS}</style>
      {empty && placeholder ? (
        <div style={css.placeholder} aria-hidden>
          {placeholder}
        </div>
      ) : null}
      <div
        ref={editorRef}
        className="rte-content"
        contentEditable
        role="textbox"
        aria-multiline
        aria-label={placeholder ?? 'Texto'}
        aria-invalid={invalid}
        style={css.editor}
        onInput={emit}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        onPaste={(e) => {
          // Cola só o texto, sem a formatação de outros sites.
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}
      />
    </div>
  );
}

const isEmpty = (el: HTMLElement) => !el.textContent?.trim() && !el.querySelector('li');

function readActive(): RichTextActive {
  const state = (c: RichTextCommand) => {
    try {
      return document.queryCommandState(c);
    } catch {
      return false;
    }
  };
  return { bold: state('bold'), italic: state('italic'), insertOrderedList: state('insertOrderedList'), insertUnorderedList: state('insertUnorderedList') };
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Estilos do conteúdo editável (escopados na classe, para não vazar na web). */
const EDITOR_CSS = `
.rte-content { outline: none; }
.rte-content p, .rte-content div { margin: 0 0 8px; }
.rte-content ol, .rte-content ul { margin: 0 0 8px; padding-left: 24px; }
.rte-content li { margin-bottom: 4px; }
.rte-content li::marker { color: ${colors.primary}; font-weight: 700; }
.rte-content > :last-child { margin-bottom: 0; }
`;

const css: Record<string, CSSProperties> = {
  box: {
    position: 'relative',
    boxSizing: 'border-box',
    width: '100%',
    fontFamily: FONT,
    WebkitTapHighlightColor: 'transparent',
  },
  editor: {
    minHeight: 140,
    padding: '10px 12px',
    fontSize: 16,
    lineHeight: '23px',
    color: colors.text,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    WebkitUserSelect: 'text',
    userSelect: 'text',
  },
  placeholder: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    fontSize: 16,
    lineHeight: '23px',
    color: colors.muted,
    pointerEvents: 'none',
  },
};
