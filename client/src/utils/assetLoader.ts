const assets = import.meta.glob('../../../assets/{icons,brand,illustrations}/**/*.{svg,png}', {eager:true, query:'?url', import:'default'}) as Record<string,string>;
// The real supplied stylesheet is bundled automatically when it is copied into assets/tokens.
import.meta.glob('../../../assets/tokens/tokens.css', {eager:true});

export function assetUrl(folder: 'icons'|'brand'|'illustrations', name: string): string | undefined {
  return assets[`../../../assets/${folder}/${name}`];
}
