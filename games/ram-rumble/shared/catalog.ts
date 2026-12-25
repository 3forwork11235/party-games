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

export const RAM_CATALOG: ProductDef[] = [
  skin('skin_ram_gold', '\u{1F451}', 50),
  skin('skin_ram_rainbow', '\u{1F308}', 40),
  skin('skin_ram_robot', '\u{1F916}', 40),
];

/** Структурно совместим с MonetizationOverride из @party/monetization. */
export const RAM_MONETIZATION = {
  web: { interstitial: { everyNthBreak: 3 } },
  yandex: { interstitial: { everyNthBreak: 3 } },
};
