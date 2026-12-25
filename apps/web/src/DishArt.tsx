/** Rysunki dań (widok z góry), składane z kilku kształtów. Miejsce na prawdziwe zdjęcia: podmień ten komponent. */
const C = (x: number, y: number, r: number, f: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const G = (x: number, y: number, a: number, s: string) => `<g transform="translate(${x} ${y}) rotate(${a})">${s}</g>`;
const rep = (l: number[][], f: (x: number, y: number, a: number) => string) => l.map(([x, y, a = 0]) => f(x, y, a)).join("");
const sprig = (x: number, y: number, a: number) =>
  G(
    x,
    y,
    a,
    '<path d="M0 0V-20M0-6l-7-6M0-6l7-6M0-13l-5-5M0-13l5-5" stroke="#3f8a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  );
const plate = C(105, 109, 90, "#0002") + C(100, 100, 90, "#fff") + C(100, 100, 66, "#eceef0") + C(98, 97, 64, "#f8f9fa");
const bowl = (a: string, b: string) => C(106, 111, 88, "#0002") + C(100, 100, 88, "#fff") + C(100, 100, 74, b) + C(98, 97, 71, a);
const egg = (x: number, y: number, a: number) =>
  G(x, y, a, '<ellipse rx="19" ry="15" fill="#fff"/><circle r="8" fill="#ffb01f"/><circle cx="-2" cy="-2" r="3" fill="#ffd36b"/>');
const cup = (f: string) => C(107, 110, 58, "#0002") + C(100, 100, 58, "#fff") + C(100, 100, 48, f);
const ART: Record<string, string> = {
  zurek:
    bowl("#ead9a6", "#c9b274") +
    egg(78, 82, -20) +
    egg(118, 72, 30) +
    rep(
      [
        [96, 128, 10],
        [130, 112, -30],
        [70, 122, 50],
      ],
      (x, y, a) => G(x, y, a, '<ellipse rx="16" ry="11" fill="#b9785a"/><ellipse cx="-1" cy="-2" rx="13" ry="8" fill="#e0aa8c"/>'),
    ) +
    sprig(110, 108, 20) +
    sprig(62, 98, -60),
  pomidorowa:
    bowl("#e8492c", "#b8301a") +
    '<path d="M60 92q16-20 32 0t32 0t22-6M58 118q18 18 36 0t34 0M80 70q14-12 30 0" stroke="#ffe0a0" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M100 100q22-24 28 0t-30 16t-20-24" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" opacity=".9"/>' +
    sprig(76, 136, -40) +
    sprig(134, 132, 40),
  chlodnik:
    bowl("#ee6fa8", "#c04480") +
    egg(100, 88, 10) +
    rep(
      [
        [66, 86],
        [138, 106],
        [88, 132],
        [122, 138],
        [66, 116],
      ],
      (x, y) => C(x, y, 12, "#7fb84e") + C(x, y, 9.5, "#dcf0bb") + C(x - 3, y, 1.5, "#a4c97a") + C(x + 3, y + 1, 1.5, "#a4c97a"),
    ) +
    sprig(136, 78, 30) +
    sprig(104, 122, -20),
  pierogi:
    plate +
    rep(
      [
        [72, 66, -20],
        [122, 64, 24],
        [58, 106, -70],
        [102, 102, 8],
        [144, 104, 70],
        [80, 142, 200],
        [124, 140, 160],
      ],
      (x, y, a) =>
        G(
          x,
          y,
          a,
          '<path d="M-25 9Q-24-19 0-19T25 9Q0 17-25 9Z" fill="#d6aa5e" transform="translate(2 4)"/><path d="M-25 9Q-24-19 0-19T25 9Q0 17-25 9Z" fill="#fbe5b2"/><path d="M-19 7l3-5M-10 10l2-6M0 11V5M10 10l-2-6M19 7l-3-5" stroke="#d9b06a" stroke-width="2.2"/><path d="M-13-5Q-8-13 2-13" stroke="#fff8e2" stroke-width="4" fill="none" stroke-linecap="round"/>',
        ),
    ) +
    rep(
      [
        [88, 84],
        [116, 88],
        [96, 120],
        [118, 118],
        [78, 104],
      ],
      (x, y) => C(x, y, 5, "#8a4a1c") + C(x + 5, y + 3, 4, "#c67a34"),
    ),
  schabowy:
    plate +
    '<path d="M50 84Q54 46 98 50T140 92Q138 122 100 118T50 84Z" fill="#8f5113" transform="translate(3 5)"/><path d="M50 84Q54 46 98 50T140 92Q138 122 100 118T50 84Z" fill="#d98a2b"/>' +
    rep(
      [
        [70, 76],
        [88, 64],
        [106, 74],
        [122, 88],
        [92, 92],
        [74, 94],
        [108, 104],
      ],
      (x, y) => C(x, y, 5, "#efb257") + C(x + 6, y + 5, 2.5, "#a8641c"),
    ) +
    rep(
      [
        [116, 140],
        [136, 126],
        [96, 146],
      ],
      (x, y) => C(x + 1, y + 2, 15, "#d9b24e") + C(x, y, 14, "#ffe28a"),
    ) +
    rep(
      [
        [60, 122],
        [74, 136],
        [56, 138],
      ],
      (x, y) => C(x, y, 12, "#7fb84e") + C(x, y, 9.5, "#e4f4cd"),
    ) +
    sprig(122, 138, 10),
  placki:
    plate +
    rep(
      [
        [82, 78],
        [122, 88],
        [88, 122],
      ],
      (x, y) => C(x + 3, y + 5, 34, "#8f5113") + C(x, y, 34, "#d9922e") + C(x - 3, y - 4, 24, "#efb653"),
    ) +
    '<path d="M82 92Q100 74 124 92T126 124T88 126T82 92Z" fill="#7a2c18"/>' +
    rep(
      [
        [98, 98],
        [116, 104],
        [102, 118],
        [118, 120],
      ],
      (x, y) => C(x, y, 9, "#a84a2a") + C(x - 2, y - 3, 4, "#c96c45"),
    ) +
    C(108, 108, 9, "#fff") +
    sprig(110, 108, 30),
  golabki:
    plate +
    '<path d="M44 104Q50 60 100 62T158 108Q150 146 98 144T44 104Z" fill="#dd4326"/>' +
    rep(
      [
        [82, 92, -14],
        [116, 114, -14],
      ],
      (x, y, a) =>
        G(
          x,
          y,
          a,
          '<rect x="-36" y="-16" width="72" height="36" rx="17" fill="#6d8d33"/><rect x="-36" y="-19" width="72" height="35" rx="17" fill="#b5cf6b"/><path d="M-28-6Q0-16 28-4M-26 5Q0-4 26 7M-10-17Q-6 0-12 15" stroke="#d9e9a4" stroke-width="3" fill="none"/>',
        ),
    ) +
    '<path d="M74 82Q92 78 102 100T132 118" stroke="#dd4326" stroke-width="11" fill="none" stroke-linecap="round"/>' +
    sprig(96, 106, 20),
  sernik:
    plate +
    '<path d="M52 124L142 62L152 120Z" fill="#b97f3a" transform="translate(2 9)"/><path d="M52 124L142 62L152 120Z" fill="#ffe9a8"/><path d="M142 62L152 120l-9 1L134 68Z" fill="#c98b3d"/>' +
    rep(
      [
        [112, 100],
        [128, 92],
        [124, 110],
      ],
      (x, y) => C(x + 1, y + 2, 9, "#6d0820") + C(x, y, 9, "#c2183f") + C(x - 3, y - 3, 2.5, "#ffb3c4"),
    ) +
    '<path d="M66 138q24 14 58 4" stroke="#c2183f" stroke-width="7" fill="none" stroke-linecap="round"/>',
  szarlotka:
    plate +
    '<rect x="50" y="66" width="70" height="66" rx="5" fill="#a2622a" transform="translate(3 6)"/><rect x="50" y="66" width="70" height="66" rx="5" fill="#e6ab5c"/>' +
    rep(
      [
        [64, 80],
        [84, 76],
        [104, 84],
        [70, 102],
        [92, 98],
        [108, 112],
        [80, 120],
        [60, 118],
      ],
      (x, y) => C(x, y, 7, "#f6cd8a") + C(x + 4, y + 4, 4, "#c78238"),
    ) +
    C(137, 116, 25, "#d8c9a8") +
    C(134, 112, 25, "#fff6dc") +
    C(127, 104, 9, "#fff") +
    sprig(134, 112, 40),
  lemoniada:
    cup("#fbe98a") +
    rep(
      [
        [84, 84, 10],
        [116, 112, 40],
      ],
      (x, y, a) => G(x, y, a, '<rect x="-14" y="-14" width="28" height="28" rx="6" fill="#fff" opacity=".75"/>'),
    ) +
    C(114, 82, 20, "#f5c518") +
    C(114, 82, 16.5, "#fff7c4") +
    '<path d="M114 67v30M99 82h30M103 71l22 22M125 71l-22 22" stroke="#f5c518" stroke-width="2"/>' +
    rep(
      [
        [84, 116, -40],
        [94, 126, 20],
      ],
      (x, y, a) => G(x, y, a, '<ellipse rx="7" ry="14" fill="#3f9a4a"/><path d="M0-12V12" stroke="#8fd08f" stroke-width="1.6"/>'),
    ),
  kompot:
    cup("#c2183f") +
    rep(
      [
        [84, 88],
        [108, 80],
        [118, 104],
        [88, 116],
      ],
      (x, y) => C(x, y, 10, "#7d0b25") + C(x - 3, y - 3, 3, "#f08aa2"),
    ) +
    G(106, 122, 20, '<path d="M-13 4A14 14 0 0 1 13 4Z" fill="#ffe3a1" stroke="#d3202f" stroke-width="2.5"/>'),
  kawa:
    C(107, 112, 76, "#0002") +
    C(100, 100, 76, "#fff") +
    C(100, 100, 54, "#e6e6e6") +
    '<rect x="140" y="92" width="34" height="15" rx="7" fill="#fff"/>' +
    C(100, 100, 48, "#fff") +
    C(100, 100, 41, "#8a5230") +
    '<path d="M100 130C62 104 80 74 100 92C120 74 138 104 100 130Z" fill="#fbe9d2"/>',
};

export function DishArt({ id }: { id: string }) {
  // Treść to wyłącznie stałe z tego pliku, nigdy dane od użytkownika.
  return <svg viewBox="4 4 194 198" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[id] ?? plate }} />;
}
