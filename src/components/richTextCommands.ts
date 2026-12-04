/** Formatação oferecida pelo editor de texto rico (comandos do `document.execCommand`). */
export type RichTextCommand = 'bold' | 'italic' | 'insertOrderedList' | 'insertUnorderedList';
export type RichTextActive = Record<RichTextCommand, boolean>;
export const NO_ACTIVE: RichTextActive = { bold: false, italic: false, insertOrderedList: false, insertUnorderedList: false };

/** O que o lado nativo (barra de formatação) chama no editor (o argumento chega serializado da ponte). */
export type RichTextEditorHandle = { run: (command: unknown) => void };
