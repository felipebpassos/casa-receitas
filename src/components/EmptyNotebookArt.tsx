import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { colors } from './theme';

/** Brilho de 4 pontas (lados curvos para dentro), centrado em (cx, cy). */
const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;

/**
 * Ilustração do caderno vazio: caderno de receitas aberto (texto à esquerda, lista de ingredientes
 * à direita), fita marcadora e dois brilhos. Mesmo estilo da EmptyPantryArt:
 * monocromática (cor da marca e o tom claro dela), traço arredondado, bolha clara e pontinho.
 * Desenhada em 160×120.
 */
export function EmptyNotebookArt({ width = 160, color = colors.primary, tint = colors.primaryLight }: { width?: number; color?: string; tint?: string }) {
  return (
    <Svg width={width} height={(width * 120) / 160} viewBox="0 0 160 120" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Fundo: bolha clara grande, uma menor e um pontinho */}
      <Circle cx={80} cy={62} r={46} fill={tint} />
      <Circle cx={134} cy={38} r={8} fill={tint} />
      <Circle cx={24} cy={76} r={3} fill={color} opacity={0.35} />

      {/* Sombra no chão */}
      <Ellipse cx={80} cy={103} rx={46} ry={3.5} fill={color} opacity={0.12} />

      {/* Capa, aparecendo por baixo das páginas */}
      <Path d="M30 46 V96 C52 92 70 94 80 100 C90 94 108 92 130 96 V46" fill={tint} stroke={color} strokeWidth={2.2} />

      {/* Páginas */}
      <Path d="M80 45 C70 38 52 37 34 41 V92 C52 88 70 89 80 96 Z" fill={colors.card} stroke={color} strokeWidth={2.2} />
      <Path d="M80 45 C90 38 108 37 126 41 V92 C108 88 90 89 80 96 Z" fill={colors.card} stroke={color} strokeWidth={2.2} />

      {/* Página da esquerda: título e texto */}
      <Path d="M43 53 Q56 50.5 70 53.5" stroke={color} strokeWidth={2.2} />
      <G stroke={color} strokeWidth={1.6} opacity={0.55}>
        <Path d="M43 62 Q57 59.5 72 62.5" />
        <Path d="M43 69.5 Q57 67 72 70" />
        <Path d="M43 77 Q53 75 63 76.5" />
      </G>

      {/* Página da direita: lista de ingredientes (pontinho e linha) */}
      <G stroke={color} strokeWidth={1.6} opacity={0.55}>
        <Path d="M94 54 Q103 52 111 53" />
        <Path d="M94 62 Q101 60.5 108 61" />
        <Path d="M94 70 Q103 68 111 69" />
        <Path d="M94 78 Q100 76.5 105 77" />
      </G>
      <G fill={color}>
        <Circle cx={89} cy={54} r={1.4} />
        <Circle cx={89} cy={62} r={1.4} />
        <Circle cx={89} cy={70} r={1.4} />
        <Circle cx={89} cy={78} r={1.4} />
      </G>

      {/* Fita marcadora, perto da borda da página da direita */}
      <Path d="M116 39.5 V104 L118.5 101 L121 104 V40" fill={color} />

      {/* Brilhos */}
      <Path d={sparkle(40, 26, 6)} fill={color} />
      <Path d={sparkle(124, 20, 4)} fill={color} opacity={0.6} />
    </Svg>
  );
}
