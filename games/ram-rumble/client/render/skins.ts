/** Скины барана (косметика, слот skin): видит только владелец. */
export interface RamPalette {
  wool: string;
  shade: string;
  face: string;
  horn: string;
  eye: string;
  extra: 'none' | 'crown' | 'antenna';
}

export function ramPalette(color: string, skin: string | undefined, t: number): RamPalette {
  const base: RamPalette = {
    wool: color,
    shade: 'rgba(0,0,0,0.22)',
    face: '#4a3b35',
    horn: '#f1d7a1',
    eye: '#fff',
    extra: 'none',
  };
  if (skin === 'skin_ram_gold') {
    return { ...base, wool: '#ffd43b', shade: '#b8860b', horn: '#fff3bf', extra: 'crown' };
  }
  if (skin === 'skin_ram_rainbow') {
    return { ...base, wool: `hsl(${Math.round((t * 120) % 360)} 90% 65%)`, horn: '#ffffff' };
  }
  if (skin === 'skin_ram_robot') {
    return {
      ...base,
      wool: '#aab4c2',
      shade: '#566173',
      face: '#2b303b',
      horn: '#7d8899',
      eye: '#ff4d4d',
      extra: 'antenna',
    };
  }
  return base;
}
