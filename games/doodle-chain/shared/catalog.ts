import type { ProductDef } from '@party/monetization';

function skin(id: string, preview: string, price: number): ProductDef {
  return {
    id,
    kind: 'cosmetic',
    category: 'skin',
    value: id,
    starsPrice: price,
    titleKey: `shop.${id}`,
    preview,
  };
}

export const DOODLE_CATALOG: ProductDef[] = [
  skin('skin_frame_gold', '🖼️', 50),
  skin('skin_frame_note', '📓', 30),
  skin('skin_frame_neon', '💡', 40),
];

/** Структурно совместим с MonetizationOverride из @party/monetization. */
export const DOODLE_MONETIZATION = {
  web: { interstitial: { everyNthBreak: 3 } },
  yandex: { interstitial: { everyNthBreak: 3 } },
};
