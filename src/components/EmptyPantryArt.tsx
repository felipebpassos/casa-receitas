import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

/** Brilho de 4 pontas (lados curvos para dentro), centrado em (cx, cy). */
const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;

/**
 * Fileira da trama: linha ondulada de x1 a x2, subindo e descendo a cada `half` (o vão entre as varetas),
 * começando para baixo (`start` 1) ou para cima (-1). Fileiras vizinhas começam ao contrário: parece trançado.
 */
function weaveRow(x1: number, x2: number, y: number, start: 1 | -1, half = 6.5, amp = 1.4): string {
  let d = `M${x1} ${y}`;
  let s = start;
  for (let x = x1; x < x2 - 0.01; x += half) {
    const nx = Math.min(x + half, x2);
    d += ` Q${((x + nx) / 2).toFixed(2)} ${(y + s * amp * 2).toFixed(2)} ${nx.toFixed(2)} ${y}`;
    s = -s as 1 | -1;
  }
  return d;
}

/** Folha deitada para a direita, a partir de (0, 0); posicionada com translate/rotate. */
const LEAF = 'M0 0 C4 -5.5 12 -5.5 16 0 C12 5.5 4 5.5 0 0 Z';

/**
 * Ilustração da despensa vazia: cesta de vime vazia, em traço, com um raminho caindo e dois brilhos.
 * Monocromática (a cor da marca e o tom claro dela), no traço arredondado dos ícones do app
 * e com a bolha clara e o pontinho das folhas (Sheet). Desenhada em 160×120.
 */
export function EmptyPantryArt({ width = 160, color = colors.primary, tint = colors.primaryLight }: { width?: number; color?: string; tint?: string }) {
  return (
    <Svg width={width} height={(width * 120) / 160} viewBox="0 0 160 120" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Fundo: bolha clara grande, uma menor e um pontinho */}
      <Circle cx={80} cy={64} r={46} fill={tint} />
      <Circle cx={28} cy={50} r={9} fill={tint} />
      <Circle cx={138} cy={70} r={3} fill={color} opacity={0.35} />

      {/* Sombra no chão */}
      <Ellipse cx={80} cy={105} rx={38} ry={3.5} fill={color} opacity={0.12} />

      {/* Alça: traço de fora e um mais fino por dentro (o vime dobrado), amarrada na borda */}
      <Path d="M46 63 C46 24 114 24 114 63" stroke={color} strokeWidth={2.4} />
      <Path d="M53 63 C53 34 107 34 107 63" stroke={color} strokeWidth={1.4} opacity={0.5} />
      <G stroke={color} strokeWidth={1.6}>
        <Path d="M44 57 L55 53" />
        <Path d="M44 61 L55 57" />
        <Path d="M116 57 L105 53" />
        <Path d="M116 61 L105 57" />
      </G>

      {/* Corpo da cesta */}
      <Path d="M40 72 H120 L112 99 Q110.8 103 106.6 103 H53.4 Q49.2 103 48 99 Z" fill={colors.card} stroke={color} strokeWidth={2.2} />
      {/* Trama: varetas (abrindo um pouco para cima) e fileiras onduladas, desencontradas */}
      <G stroke={color} strokeWidth={1.4} opacity={0.4}>
        <Line x1={54} y1={76} x2={58} y2={100} />
        <Line x1={67} y1={76} x2={69} y2={100} />
        <Line x1={80} y1={76} x2={80} y2={100} />
        <Line x1={93} y1={76} x2={91} y2={100} />
        <Line x1={106} y1={76} x2={102} y2={100} />
      </G>
      <G stroke={color} strokeWidth={1.8} opacity={0.8}>
        <Path d={weaveRow(43.5, 116.5, 81, 1)} />
        <Path d={weaveRow(45.5, 114.5, 88.5, -1)} />
        <Path d={weaveRow(47.5, 112.5, 96, 1)} />
      </G>

      {/* Borda, por cima do corpo, com um pontilhado de vime */}
      <Rect x={34} y={62} width={92} height={11} rx={5.5} fill={colors.card} stroke={color} strokeWidth={2.2} />
      <Line x1={41} y1={67.5} x2={119} y2={67.5} stroke={color} strokeWidth={1.8} strokeDasharray="0.1 5.5" opacity={0.6} />

      {/* Raminho caindo, à direita da alça */}
      <Path d="M114 14 C122 18 127 26 125 38" stroke={color} strokeWidth={1.6} />
      <G transform="translate(116 15.5) rotate(-25)">
        <Path d={LEAF} fill={tint} stroke={color} strokeWidth={1.6} />
        <Path d="M2.5 0 H12.5" stroke={color} strokeWidth={1.1} />
      </G>
      <G transform="translate(125.5 29) rotate(165)">
        <Path d={LEAF} fill={tint} stroke={color} strokeWidth={1.6} />
        <Path d="M2.5 0 H12.5" stroke={color} strokeWidth={1.1} />
      </G>

      {/* Brilhos: começar algo */}
      <Path d={sparkle(38, 28, 6)} fill={color} />
      <Path d={sparkle(132, 88, 4)} fill={color} opacity={0.6} />
    </Svg>
  );
}
