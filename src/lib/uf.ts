import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * Estado onde a pessoa está (UF), pela localização do celular, com permissão. Hoje vai junto dos
 * pedidos à IA, que usa para a versão regional dos pratos e, só quando fizer sentido, ingredientes
 * mais fáceis de achar ali; outros usos podem ler o mesmo `useUf`.
 * Só a sigla fica salva, neste celular: a posição não é guardada nem enviada.
 * Sem interface própria: a permissão é pedida uma vez, ao abrir o app (ver askLocationOnce na tela
 * inicial); negada, não insiste. Ao criar um novo uso, revise o texto da permissão no app.json.
 */

/** Estados e nomes. O servidor tem a mesma lista (supabase/functions/import-recipe/prompt.ts). */
const UF_NAMES = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal',
  ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais',
  PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
  SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
} as const;

export type Uf = keyof typeof UF_NAMES;

const isUf = (v: unknown): v is Uf => typeof v === 'string' && Object.prototype.hasOwnProperty.call(UF_NAMES, v);

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
const UF_BY_NAME = new Map<string, Uf>([
  ...Object.entries(UF_NAMES).map(([uf, name]) => [plain(name), uf as Uf] as const),
  ['federal district', 'DF'],
]);

/**
 * Estado do endereço que o celular devolve: vem como sigla ("PE", comum no iPhone) ou nome, às vezes
 * com prefixo e no idioma do aparelho ("Pernambuco", "State of Pernambuco", "Estado de São Paulo").
 */
export function ufFromRegion(region: string | null | undefined): Uf | null {
  if (!region) return null;
  const code = region.trim().toUpperCase();
  if (isUf(code)) return code;
  return UF_BY_NAME.get(plain(region).replace(/^(state of|estado d[aeo]s?)\s+/, '')) ?? null;
}

// ------------------------------------------------------------------ store

const KEY = 'receitas-de-casa:uf:v2';
/** Com permissão, confere de novo o estado depois de uma semana (a pessoa pode ter se mudado). */
const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
/** Na web não dá para saber o estado pela posição (o endereço só existe no Android e no iPhone). */
const supported = Platform.OS !== 'web';

let current: Uf | null = null;
let checkedAt = 0;
/** Situação da permissão (null: sem localização). Atualizada ao perguntar, para não perguntar de novo. */
let permission: Location.PermissionStatus | null = null;
let started: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(uf: Uf | null) {
  if (uf === current) return;
  current = uf;
  for (const l of listeners) l();
}

/** Posição aproximada → estado. Fora do Brasil (ou sem resposta), sem estado. Erros: mantém o que tinha. */
async function locate() {
  try {
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 24 * 60 * 60 * 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const [address] = await Location.reverseGeocodeAsync(position.coords);
    const inBrazil = !address?.isoCountryCode || address.isoCountryCode.toUpperCase() === 'BR';
    const uf = inBrazil ? ufFromRegion(address?.region) : null;
    checkedAt = Date.now();
    set(uf);
    await AsyncStorage.setItem(KEY, JSON.stringify({ uf, at: checkedAt }));
  } catch {
    // Sem sinal, serviço de localização desligado etc.: tenta de novo na próxima vez.
  }
}

/**
 * Primeira leitura, sem pedir nada: o estado salvo e a permissão atual. Com permissão e o estado
 * velho, confere de novo. Sem permissão (tirada nas configurações), o estado salvo deixa de valer.
 */
function start(): Promise<void> {
  started ??= (async () => {
    if (!supported) return;
    try {
      const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as { uf?: unknown; at?: unknown } | null;
      permission = (await Location.getForegroundPermissionsAsync()).status;
      if (permission !== Location.PermissionStatus.GRANTED) return;
      if (saved && isUf(saved.uf)) set(saved.uf);
      if (saved && typeof saved.at === 'number') checkedAt = saved.at;
      if (Date.now() - checkedAt > REFRESH_MS) await locate();
    } catch {
      permission = null;
    }
  })();
  return started;
}

function subscribe(l: () => void) {
  listeners.add(l);
  void start();
  return () => listeners.delete(l);
}

/** Estado onde a pessoa está (null: sem permissão, fora do Brasil ou ainda descobrindo). */
export function useUf(): Uf | null {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

/**
 * Pede a permissão de localização se ela nunca foi respondida (a janela do sistema) e, se der,
 * descobre o estado. Negada uma vez, não pergunta de novo.
 */
export async function askLocationOnce(): Promise<void> {
  await start();
  if (permission !== Location.PermissionStatus.UNDETERMINED) return;
  // Marca antes de abrir a janela: outra chamada no meio do caminho não pergunta de novo.
  permission = Location.PermissionStatus.DENIED;
  try {
    permission = (await Location.requestForegroundPermissionsAsync()).status;
    if (permission === Location.PermissionStatus.GRANTED) await locate();
  } catch {
    // Sem como pedir (ex.: módulo indisponível): segue sem estado.
  }
}
