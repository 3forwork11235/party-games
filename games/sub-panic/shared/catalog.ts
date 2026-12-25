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

export const SUB_CATALOG: ProductDef[] = [
  skin('skin_sub_gold', '\u{1F451}', 50),
  skin('skin_sub_candy', '\u{1F36C}', 30),
  skin('skin_sub_retro', '\u{1F4FB}', 40),
];

/** Структурно совместим с MonetizationOverride из @party/monetization. */
export const SUB_MONETIZATION = {
  web: { interstitial: { everyNthBreak: 3 } },
  yandex: { interstitial: { everyNthBreak: 3 } },
};
