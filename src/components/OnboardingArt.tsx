import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { sparkle } from './artShapes';
import { colors } from './theme';

// Ilustrações do onboarding, no estilo das de caderno e despensa vazios: monocromáticas
// (cor da marca e o tom claro dela), traço arredondado, bolha clara e pontinho. Desenhadas em 160×120.

type ArtProps = { width?: number; color?: string; tint?: string };

/** Criar com IA: receita em cartão, com um brilho grande (a IA) e o "play" de um vídeo (importar das redes). */
export function AiArt({ width = 160, color = colors.primary, tint = colors.primaryLight }: ArtProps) {
  return (
    <Svg width={width} height={(width * 120) / 160} viewBox="0 0 160 120" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={80} cy={62} r={46} fill={tint} />
      <Circle cx={28} cy={44} r={8} fill={tint} />
      <Circle cx={138} cy={82} r={3} fill={color} opacity={0.35} />
      <Ellipse cx={80} cy={104} rx={34} ry={3.5} fill={color} opacity={0.12} />

      {/* Cartão da receita, um pouco inclinado: título e linhas */}
      <G transform="rotate(-6 80 64)">
        <Rect x={52} y={28} width={56} height={72} rx={6} fill={colors.card} stroke={color} strokeWidth={2.2} />
        <Path d="M61 42 H88" stroke={color} strokeWidth={2.4} />
        <G stroke={color} strokeWidth={1.6} opacity={0.55}>
          <Path d="M61 54 H99" />
          <Path d="M61 62 H95" />
          <Path d="M61 70 H99" />
          <Path d="M61 78 H86" />
        </G>
      </G>

      {/* "Play" de vídeo: importar do YouTube, TikTok, Instagram */}
      <Circle cx={54} cy={92} r={11} fill={color} />
      <Path d="M50.5 86.5 L59 92 L50.5 97.5 Z" fill={colors.card} />

      {/* Brilhos: a IA */}
      <Path d={sparkle(112, 30, 12)} fill={color} />
      <Path d={sparkle(127, 52, 5)} fill={color} opacity={0.6} />
      <Path d={sparkle(40, 24, 4)} fill={color} opacity={0.6} />
    </Svg>
  );
}

/** Quadradinho do calendário: um dia. */
function Day({ x, y, fill, opacity = 1 }: { x: number; y: number; fill: string; opacity?: number }) {
  return <Rect x={x} y={y} width={9} height={8} rx={2} fill={fill} opacity={opacity} />;
}

/** Caixinha marcada da lista de compras. */
function Checked({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <>
      <Rect x={x} y={y} width={7} height={7} rx={1.8} fill={color} />
      <Path d={`M${x + 1.3} ${y + 3.2} L${x + 2.7} ${y + 4.6} L${x + 5} ${y + 1.6}`} stroke={colors.card} strokeWidth={1.4} />
    </>
  );
}

/** Planejar a semana: calendário (alguns dias com receita, hoje em destaque) e a lista de compras na frente. */
export function WeekArt({ width = 160, color = colors.primary, tint = colors.primaryLight }: ArtProps) {
  const cols = [41, 55, 69, 83];
  const rows = [53, 65, 77];
  return (
    <Svg width={width} height={(width * 120) / 160} viewBox="0 0 160 120" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={80} cy={62} r={46} fill={tint} />
      <Circle cx={134} cy={36} r={8} fill={tint} />
      <Circle cx={24} cy={84} r={3} fill={color} opacity={0.35} />
      <Ellipse cx={82} cy={104} rx={44} ry={3.5} fill={color} opacity={0.12} />

      {/* Calendário: argolas, cabeçalho e os dias */}
      <Rect x={34} y={32} width={66} height={62} rx={7} fill={colors.card} stroke={color} strokeWidth={2.2} />
      <Path d="M34 46 H100" stroke={color} strokeWidth={2.2} />
      <Path d="M50 27 V36 M84 27 V36" stroke={color} strokeWidth={2.6} />
      {rows.map((y, r) =>
        cols.map((x, c) => {
          const i = r * cols.length + c;
          // Hoje (cheio), dias com receita (tom claro) e os outros (bem apagados).
          if (i === 5) return <Day key={i} x={x} y={y} fill={color} />;
          if (i === 1 || i === 6 || i === 8) return <Day key={i} x={x} y={y} fill={tint} />;
          return <Day key={i} x={x} y={y} fill={color} opacity={0.15} />;
        }),
      )}

      {/* Lista de compras, inclinada na frente: dois itens marcados e um a pegar */}
      <G transform="rotate(7 112 78)">
        <Rect x={92} y={52} width={40} height={50} rx={5} fill={colors.card} stroke={color} strokeWidth={2.2} />
        <Checked x={99} y={61} color={color} />
        <Checked x={99} y={73} color={color} />
        <Rect x={99} y={85} width={7} height={7} rx={1.8} stroke={color} strokeWidth={1.6} />
        <G stroke={color} strokeWidth={1.6}>
          <Path d="M111 64.5 H124" opacity={0.4} />
          <Path d="M111 76.5 H121" opacity={0.4} />
          <Path d="M111 88.5 H125" opacity={0.75} />
        </G>
      </G>

      <Path d={sparkle(30, 28, 6)} fill={color} />
      <Path d={sparkle(140, 62, 4)} fill={color} opacity={0.6} />
    </Svg>
  );
}
