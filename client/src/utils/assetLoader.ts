const assets = import.meta.glob('../assets/{icons,brand,illustrations}/**/*.{svg,png}', {eager:true, query:'?url', import:'default'}) as Record<string,string>;
// Bundle the supplied stylesheet when present in src/assets/tokens.
import.meta.glob('../assets/tokens/tokens.css', {eager:true});

export function assetUrl(folder: 'icons'|'brand'|'illustrations', name: string): string | undefined {
  return assets[`../assets/${folder}/${name}`];
}
