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

export const PENGUIN_CATALOG: ProductDef[] = [
  skin('skin_peng_scarf', '\u{1F9E3}', 30),
  skin('skin_peng_crown', '\u{1F451}', 50),
  skin('skin_peng_ninja', '\u{1F977}', 40),
];

/** Структурно совместим с MonetizationOverride из @party/monetization. */
export const PENGUIN_MONETIZATION = {
  web: { interstitial: { everyNthBreak: 3 } },
  yandex: { interstitial: { everyNthBreak: 3 } },
};
