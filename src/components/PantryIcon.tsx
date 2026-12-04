import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Ícone da Despensa: armário simples com duas portas lado a lado, uma maçaneta (ponto) em cada e duas pernas.
 * Desenhado em 24×24 com traço no peso dos ícones "outline" do Ionicons, para ficar ao lado deles na barra de abas.
 */
export function PantryIcon({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {/* Corpo e divisão das portas */}
      <Rect x={3.5} y={3.5} width={17} height={14.5} rx={2} />
      <Path d="M12 3.5V18" />
      {/* Pernas */}
      <Path d="M6.5 18v2.5M17.5 18v2.5" />
      {/* Maçanetas, perto da divisão */}
      <Circle cx={9.6} cy={10.75} r={1} fill={color} stroke="none" />
      <Circle cx={14.4} cy={10.75} r={1} fill={color} stroke="none" />
    </Svg>
  );
}
