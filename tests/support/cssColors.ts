/**
 * Guard de tokens de la cascada CSS: un parcial de componente no puede fijar un
 * color a mano, todo cuelga de `var(--token)`. Detecta hex, funciones de color
 * absolutas y colores con nombre.
 */

/** Colores con nombre de CSS Color 4. `transparent` y `currentcolor` son keywords: no entran. */
const NAMED_COLORS = (
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue ' +
  'blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk ' +
  'crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki ' +
  'darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
  'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue ' +
  'dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite ' +
  'gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki ' +
  'lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
  'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen ' +
  'lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen ' +
  'magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen ' +
  'mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream ' +
  'mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
  'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum ' +
  'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown ' +
  'seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen ' +
  'steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
).split(' ');

/**
 * `#rgb`/`#rrggbb` (tambien 4 y 8 digitos con alfa). El lookahead evita leer el
 * prefijo de un identificador mas largo: `#badge-seam-score` no es `#bad`.
 */
const HEX_RE = /#[0-9a-fA-F]{3,8}(?![0-9a-zA-Z_-])/g;

/**
 * Funciones de color absolutas: `rgb`/`hsl` con o sin alfa, `hwb`, `lab`/`lch`,
 * `oklab`/`oklch` y `color(<espacio>)`. Dos lookaheads descartan los derivados
 * del tema: el primer componente tiene que ser numerico (`rgb(var(--c))` y
 * `hsl(var(--h) ...)` no cuentan) y `color(from ...)` es un color relativo. El
 * hallazgo se queda en el nombre (`rgb(`, `oklch(`, `color(`), sin arrastrar el
 * primer digito, para poder compararlo exacto en los fixtures.
 */
const COLOR_FUNCTION_RE =
  /\b(?:(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?=\s*[-+.\d])|color\((?!\s*from\b))/gi;

/**
 * Nombre de color como palabra CSS completa: no cuenta dentro de un
 * identificador ni de un token (`white-space`, `--color-red`, `.is-white`).
 */
const NAMED_COLOR_RE = new RegExp(`(?<![\\w-])(?:${NAMED_COLORS.join('|')})(?![\\w-])`, 'gi');

/** Un comentario puede citar un color sin aplicarlo. */
function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, ' ');
}

interface ColorScanOptions {
  /**
   * Nombres de color (`red`, `teal`...). Solo tiene sentido en CSS: en
   * TypeScript chocan con prosa e identificadores (`'green'` en un prompt,
   * `Math.tan`), asi que las suites que escanean `.ts` los desactivan y siguen
   * cubriendo hex y funciones de color.
   */
  names?: boolean;
}

/** Colores literales aplicados por `source`, sin repeticiones y ordenados. */
export function findLiteralColors(source: string, options: ColorScanOptions = {}): string[] {
  const text = stripCssComments(source);
  const found = new Set<string>();
  for (const match of text.matchAll(HEX_RE)) found.add(match[0].toLowerCase());
  for (const match of text.matchAll(COLOR_FUNCTION_RE)) found.add(match[0].toLowerCase());
  if (options.names !== false) {
    for (const match of text.matchAll(NAMED_COLOR_RE)) found.add(match[0].toLowerCase());
  }
  return [...found].sort();
}
