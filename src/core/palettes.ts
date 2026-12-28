// Original palettes. Each one fills the same six roles, so a motif can ask for
// "green" and always get the colour that plays the green part in that palette.

export type Role = 'red' | 'green' | 'gold' | 'blue' | 'light' | 'dark';

export interface Palette {
  id: string;
  name: string;
  bg: string;
  roles: Record<Role, string>;
}

const p = (id: string, name: string, bg: string, red: string, green: string, gold: string, blue: string, light: string, dark: string): Palette => ({
  id, name, bg, roles: { red, green, gold, blue, light, dark },
});

export const PALETTES: Palette[] = [
  p('winter-berry', 'Winter Berry', '#F8CDD3', '#D3233F', '#1E7A5A', '#F7B32B', '#5B8FD0', '#FFF9F2', '#4A1030'),
  p('pastel-frost', 'Pastel Frost', '#D5E8FA', '#F48BA6', '#5FBFA2', '#FFCB66', '#7C9BEA', '#FFFFFF', '#35437C'),
  p('kraft-ink', 'Kraft and Ink', '#CFA77C', '#C23B2A', '#2A2826', '#FFF1D8', '#7A4E30', '#FFFBF2', '#1C1A19'),
  p('midnight-gold', 'Midnight Gold', '#18234F', '#F0705C', '#4DB396', '#F7C04A', '#7F9CF5', '#FFF3D9', '#0C1330'),
  p('mandarin', 'Mandarin Peel', '#FF9838', '#D42A2A', '#14614A', '#FFD84F', '#FFF0D6', '#FFFDF6', '#5B1A0E'),
  p('forest-cabin', 'Forest Cabin', '#1D5A46', '#F0543F', '#8CCB6B', '#FFC247', '#A6DDE0', '#FFF6E3', '#0C2E24'),
  p('candy-cane', 'Candy Cane', '#E2283F', '#FFB3C4', '#17654F', '#FFD36B', '#FFDCE3', '#FFFFFF', '#6B0A20'),
  p('confetti', 'Confetti Night', '#B7A2F2', '#F2387C', '#12876F', '#FFE04A', '#3447C4', '#FFFFFF', '#241553'),
];

export const paletteById = (id: string): Palette => PALETTES.find((x) => x.id === id) ?? PALETTES[0];

/** Mixes two #rrggbb colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, '0')).join('');
}
