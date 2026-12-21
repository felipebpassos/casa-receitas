// Formas comuns das ilustrações do app (EmptyPantryArt, EmptyNotebookArt, OnboardingArt).

/** Brilho de 4 pontas (lados curvos para dentro), centrado em (cx, cy). */
export const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;
