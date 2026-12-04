import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import RichTextEditor from './RichTextEditor';
import { NO_ACTIVE, type RichTextActive, type RichTextCommand, type RichTextEditorHandle } from './richTextCommands';
import { useSheetScroll } from './Sheet';
import { colors, radius } from './theme';

const TOOLBAR_HEIGHT = 45;
const BORDER = 1;

/**
 * Campo de texto rico. No celular o editor roda numa WebView sem rolagem própria, cuja altura
 * acompanha o conteúdo (a rolagem fica com a tela). A barra de formatação é nativa e, dentro de
 * uma folha (`Sheet`), gruda no topo ao rolar um texto comprido, como um `position: sticky`.
 */
export function RichTextField({
  initialValue,
  onChange,
  placeholder,
  invalid,
}: {
  /** HTML inicial (já normalizado com `sanitizeRichText`). Mudanças depois de montar são ignoradas. */
  initialValue: string;
  onChange: (html: string) => void;
  placeholder?: string;
  invalid?: boolean;
}) {
  const editorRef = useRef<RichTextEditorHandle>(null);
  const boxRef = useRef<ViewInstance>(null);
  const [height, setHeight] = useState(163);
  const [active, setActive] = useState<RichTextActive>(NO_ACTIVE);
  const [focused, setFocused] = useState(false);
  const handleChange = useCallback(async (html: string) => onChange(html), [onChange]);
  const handleHeight = useCallback(async (h: number) => setHeight((prev) => (h > 0 && h !== prev ? h : prev)), []);
  const handleActive = useCallback(async (a: RichTextActive) => setActive(a), []);
  const handleFocus = useCallback(async (f: boolean) => setFocused(f), []);

  // Posição do campo dentro do conteúdo da folha: a barra gruda quando a rolagem passa dela.
  const sheetScroll = useSheetScroll();
  const contentRef = sheetScroll?.contentRef;
  const contentHeight = sheetScroll?.contentHeight;
  const [top, setTop] = useState<number | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);
  // Mede de novo quando o campo muda de lugar/tamanho ou o conteúdo da folha muda
  // (ex.: ingredientes adicionados acima, na edição).
  useEffect(() => {
    const box = boxRef.current;
    const content = contentRef?.current;
    if (!box || !content) return;
    box.measureLayout(content, (_x, y) => setTop((prev) => (prev === y ? prev : y)), () => undefined);
  }, [contentRef, contentHeight, layoutTick]);

  // Desce no máximo até a barra encostar no fim do campo.
  const maxShift = height;
  const translateY =
    sheetScroll && top != null && maxShift > 0
      ? sheetScroll.scrollY.interpolate({
          inputRange: [top + BORDER, top + BORDER + maxShift],
          outputRange: [0, maxShift],
          extrapolate: 'clamp',
        })
      : 0;

  const run = (command: RichTextCommand) => editorRef.current?.run(command);
  const borderColor = invalid ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View ref={boxRef} onLayout={() => setLayoutTick((n) => n + 1)} style={[s.box, { borderColor, backgroundColor: invalid ? '#FFF8F6' : colors.card }]}>
      <View style={{ height, marginTop: TOOLBAR_HEIGHT }}>
        <RichTextEditor
          ref={editorRef}
          initialHtml={initialValue}
          placeholder={placeholder}
          invalid={invalid}
          onChange={handleChange}
          onHeight={handleHeight}
          onActive={handleActive}
          onFocusChange={handleFocus}
          // Sem rolagem própria e sem segurar o gesto: arrastar sobre o texto rola a folha.
          dom={{ scrollEnabled: false, nestedScrollEnabled: false, style: { height, backgroundColor: 'transparent' } }}
        />
      </View>
      {/* Depois da WebView, para ficar por cima dela quando desce grudada. */}
      <Animated.View style={[s.toolbar, { transform: [{ translateY }] }]} accessibilityRole="toolbar" accessibilityLabel="Formatação">
        <ToolButton label="Negrito" icon="format-bold" active={active.bold} onPress={() => run('bold')} />
        <ToolButton label="Itálico" icon="format-italic" active={active.italic} onPress={() => run('italic')} />
        <View style={s.divider} />
        <ToolButton label="Lista numerada" icon="format-list-numbered" active={active.insertOrderedList} onPress={() => run('insertOrderedList')} />
        <ToolButton label="Lista com marcadores" icon="format-list-bulleted" active={active.insertUnorderedList} onPress={() => run('insertUnorderedList')} />
      </Animated.View>
    </View>
  );
}

function ToolButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      // Não tira o foco do texto (na web) ao tocar no botão.
      focusable={false}
      style={({ pressed }) => [s.button, active && { backgroundColor: colors.primaryLight }, pressed && { opacity: 0.6 }]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={active ? colors.primary : colors.text} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  box: {
    borderWidth: BORDER,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  toolbar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TOOLBAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
    backgroundColor: colors.background,
    borderBottomWidth: BORDER,
    borderBottomColor: colors.border,
  },
  divider: { width: 1, height: 22, backgroundColor: colors.border, marginHorizontal: 4 },
  button: { width: 38, height: 36, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
