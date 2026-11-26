// Rascunho gerado pela IA, guardado em memória entre a tela de importação e o cadastro
// (evita passar JSON grande pelos parâmetros da rota). É lido uma vez só.
import type { ImportDraft } from './recipeImport.ts';

let pending: ImportDraft | null = null;

export function setImportDraft(draft: ImportDraft) {
  pending = draft;
}

export function takeImportDraft(): ImportDraft | null {
  const draft = pending;
  pending = null;
  return draft;
}
