import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RecipeForm } from '@/components/RecipeForm';
import { takeImportDraft } from '@/lib/importDraft';

/** Cadastro de receita/preparo: folha em etapas por cima da tela anterior. Com `import=1`, abre preenchido pela IA. */
export default function RecipeNewScreen() {
  const { kind, import: fromImport } = useLocalSearchParams<{ kind?: string; import?: string }>();
  const [draft] = useState(() => (fromImport === '1' ? takeImportDraft() : null));
  return <RecipeForm initialKind={kind === 'PREP' ? 'PREP' : 'RECIPE'} draft={draft} />;
}
