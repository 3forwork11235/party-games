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

/** Скины мешка с добычей. */
export const FRIDGE_CATALOG: ProductDef[] = [
  skin('skin_bag_gold', '\u{1F451}', 50),
  skin('skin_bag_sock', '\u{1F9E6}', 30),
  skin('skin_bag_pan', '\u{1F372}', 40),
];

/** Структурно совместим с MonetizationOverride из @party/monetization. */
export const FRIDGE_MONETIZATION = {
  web: { interstitial: { everyNthBreak: 3 } },
  yandex: { interstitial: { everyNthBreak: 3 } },
};
