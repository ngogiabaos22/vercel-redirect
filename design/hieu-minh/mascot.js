/* Dàn linh vật vẽ bằng SVG. M(con, { mood, pose, prop, acc, shirt, scarf, live, head, label }) */
const M = (() => {
  const mir = s => s + `<g transform="matrix(-1 0 0 1 240 0)">${s}</g>`;
  const el = (x, y, a, b, f, r) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" style="fill:${f}"${r ? ` transform="rotate(${r} ${x} ${y})"` : ''}/>`;
  const p = (d, f) => `<path d="${d}" style="fill:${f}"/>`;
  const ln = (d, c, w = 5) => `<path d="${d}" fill="none" style="stroke:${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const INK = '#26232b', PINK = '#ff8fa8';
  /* c: lông, d: đậm, b: bụng và mõm, i: trong tai */
  const K = {
    dog: { n: 'Mực', c: 'var(--muc,#4c4757)', d: 'var(--muc2,#35313d)', b: '#f6cfa4', i: '#35313d', white: 1 },
    gold: { n: 'Chó vàng', c: '#f0a94a', d: '#cf8226', b: '#fff0d6', i: '#cf8226' },
    cat: { n: 'Mèo', c: '#ff9f5a', d: '#e17a30', b: '#fff1e2', i: '#ffc2b0' },
    fox: { n: 'Cáo', c: '#f0693a', d: '#5a2b22', b: '#fff4ea', i: '#5a2b22' },
    rabbit: { n: 'Thỏ', c: '#fff', d: '#e2dbe6', b: '#fff', i: '#ffb3c4' },
    bear: { n: 'Gấu', c: '#a9714a', d: '#85532f', b: '#f0d2ac', i: '#f0d2ac' },
    panda: { n: 'Gấu trúc', c: '#fff', d: '#35313d', b: '#fff', i: '#35313d' },
    koala: { n: 'Gấu túi', c: '#a5afc4', d: '#7f8aa3', b: '#e9edf6', i: '#f3dfe6' },
    owl: { n: 'Cú', c: '#9a6a4f', d: '#74492f', b: '#f7e3c4', i: '#74492f' },
    penguin: { n: 'Cánh cụt', c: '#3f5fa8', d: '#2c4583', b: '#fff', i: '#2c4583' },
    duck: { n: 'Vịt', c: '#ffd23f', d: '#eaa91c', b: '#fff2b8', i: '#eaa91c' },
    frog: { n: 'Ếch', c: '#6cc56b', d: '#439a4b', b: '#e2f6c8', i: '#439a4b' },
    lion: { n: 'Sư tử', c: '#ffc861', d: '#c9682a', b: '#fff1d4', i: '#c9682a' },
    tiger: { n: 'Hổ', c: '#ffa53d', d: '#4a3130', b: '#fff5e6', i: '#ffd9c0' },
    deer: { n: 'Hươu', c: '#d59a65', d: '#a96f40', b: '#fdeed8', i: '#ffd3c4' },
    buffalo: { n: 'Trâu', c: '#7d7f92', d: '#5c5e70', b: '#d9d2dc', i: '#e8b9c2' },
    elephant: { n: 'Voi', c: '#93b4dc', d: '#6c90bd', b: '#d8e7f8', i: '#ffc4d0' },
    monkey: { n: 'Khỉ', c: '#935f43', d: '#6f432b', b: '#ffdcb8', i: '#ffdcb8' }
  };
  const SKULL = 'M120 44C163 44 189 70 189 108C189 146 161 165 120 165C79 165 51 146 51 108C51 70 77 44 120 44Z';
  const back = {
    dog: () => '', gold: () => '',
    cat: k => mir(p('M58 94L56 30C56 21 65 18 72 24L112 54Z', k.c) + p('M68 72L67 41L92 58Z', k.i)),
    fox: k => mir(p('M54 98L44 22C43 12 54 8 62 16L112 54Z', k.c) + p('M48 50L44 22C43 12 54 8 62 16L74 27Z', k.d) + p('M66 74L62 44L90 60Z', '#ffd9c8')),
    rabbit: k => mir(el(90, 14, 19, 48, k.d, -9) + el(92, 14, 18, 47, k.c, -9) + el(92, 18, 9, 34, k.i, -9)),
    bear: k => mir(el(70, 58, 23, 23, k.c) + el(70, 58, 12, 12, k.i)), panda: k => mir(el(70, 56, 23, 23, k.d)), tiger: k => mir(el(70, 56, 21, 21, k.c) + el(70, 56, 11, 11, k.i)),
    koala: k => mir(el(50, 78, 34, 33, k.c) + el(50, 80, 21, 20, k.i)),
    owl: k => mir(p('M60 84C50 60 48 40 50 26C70 32 90 42 104 54Z', k.d)),
    penguin: () => '', duck: k => ln('M120 48C118 34 108 28 100 28M120 48C122 32 122 24 120 14M120 48C124 36 134 30 142 32', k.d, 9), frog: k => mir(el(82, 54, 25, 25, k.c)),
    lion: k => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.283; return el(120 + 70 * Math.cos(a), 104 + 62 * Math.sin(a), 25, 25, k.d) }).join('') + el(120, 104, 74, 66, k.d) + mir(el(74, 56, 17, 17, k.c) + el(74, 56, 8, 8, '#ffb48c')),
    deer: k => mir(ln('M92 52C84 34 84 18 74 2M86 30C76 28 68 24 62 14M88 40C96 30 98 20 98 10', '#8a5836', 8) + el(42, 84, 25, 13, k.c, 24) + el(43, 85, 15, 7, k.i, 24)),
    buffalo: k => mir(p('M80 62C44 70 12 52 16 12C18 6 24 6 27 12C34 36 60 40 96 46Z', '#f4e6cd') + p('M16 12C18 6 24 6 27 12C29 20 33 26 39 31L20 34C16 28 15 20 16 12Z', '#d5bf9c') + el(38, 96, 24, 12, k.c, 14) + el(39, 97, 14, 6, k.i, 14)),
    elephant: k => mir(el(38, 104, 40, 46, k.d) + el(40, 104, 38, 44, k.c) + el(42, 106, 24, 30, k.i)),
    monkey: k => mir(el(48, 106, 24, 24, k.c) + el(48, 106, 13, 13, k.i))
  };
  const ears = k => mir(p('M74 54C40 50 22 88 30 126C34 146 54 146 62 128C69 110 70 86 86 64Z', k.d));
  const patch = {
    dog: k => el(120, 134, 34, 25, k.b) + mir(el(97, 82, 9, 6, k.b, -12)), gold: k => el(120, 134, 34, 25, k.b), cat: k => el(120, 132, 27, 18, k.b) + ln('M120 48V64M104 50L108 64M136 50L132 64', k.d, 6) + mir(ln('M66 126L42 122M66 135L44 139', '#fff', 3)),
    fox: k => mir(p('M51 106C72 104 102 112 121 136V165C84 166 52 148 51 106Z', k.b)), rabbit: () => '', bear: k => el(120, 134, 32, 23, k.b), panda: k => mir(el(92, 110, 20, 23, k.d, 24)), koala: () => '',
    owl: k => mir(el(92, 106, 34, 34, k.b)), penguin: k => p('M120 76C104 56 66 66 66 108C66 142 92 157 120 157C148 157 174 142 174 108C174 66 136 56 120 76Z', k.b), duck: () => '', frog: k => p('M66 132C80 160 160 160 174 132C168 156 148 165 120 165C92 165 72 156 66 132Z', k.b),
    lion: k => el(120, 134, 30, 21, k.b), tiger: k => el(120, 134, 32, 22, k.b) + mir(p('M52 92L76 98L52 106ZM54 118L76 120L58 130Z', k.d)) + p('M112 45H128L120 72ZM92 50L104 47L102 66ZM148 50L136 47L138 66Z', k.d),
    deer: k => el(120, 136, 30, 22, k.b) + el(104, 66, 5, 4, k.b) + el(122, 60, 5, 4, k.b) + el(138, 68, 5, 4, k.b), buffalo: k => el(120, 138, 46, 25, k.b) + p('M98 48C104 64 112 58 118 68C124 58 134 64 142 48C130 40 110 40 98 48Z', k.d), elephant: () => '',
    monkey: k => p('M120 82C108 62 68 72 72 106C73 116 78 120 80 126C74 152 100 160 120 160C140 160 166 152 160 126C162 120 167 116 168 106C172 72 132 62 120 82Z', k.b)
  };
  const eyesOf = (kind, mood, k) => {
    const big = kind === 'owl', X = big ? 92 : kind === 'frog' ? 82 : kind === 'panda' ? 95 : 94, Y = kind === 'frog' ? 52 : big ? 106 : 108, lid = kind === 'panda' || k.white && kind !== 'panda' ? '#fff' : INK;
    const arc = up => mir(ln(up ? `M${X - 11} ${Y + 5}Q${X} ${Y - 11} ${X + 11} ${Y + 5}` : `M${X - 11} ${Y - 2}Q${X} ${Y + 10} ${X + 11} ${Y - 2}`, lid, 5.5));
    if (mood === 'joy') return arc(1); if (mood === 'sleep' || mood === 'calm') return arc(0);
    const r = mood === 'wow' ? 11 : 9.5, dx = mood === 'think' ? 3 : 0, dy = mood === 'think' ? -4 : 0, white = k.white || kind === 'panda' || big || kind === 'frog';
    const one = x => (white ? el(x, Y, big ? 19 : 14, big ? 19 : 15, '#fff') : '') + el(x + dx, Y + dy, r, r + 1, INK) + el(x + dx + 3, Y + dy - 4, 3.2, 3.2, '#fff');
    return `<g class="eye">${one(X)}${one(240 - X)}</g>` + (mood === 'think' ? ln(`M${X - 12} ${Y - 23}Q${X} ${Y - 30} ${X + 12} ${Y - 25}M${228 - X} ${Y - 32}Q${240 - X} ${Y - 38} ${252 - X} ${Y - 30}`, lid, 4.5) : mood === 'oops' || mood === 'sad' || mood === 'worry' ? mir(ln(`M${X - 12} ${Y - 18}L${X + 9} ${Y - 25}`, lid, 4.5)) : '') + (mood === 'sad' ? p(`M${X - 9} ${Y + 14}C${X - 17} ${Y + 26} ${X - 15} ${Y + 34} ${X - 9} ${Y + 34}C${X - 3} ${Y + 34} ${X - 1} ${Y + 26} ${X - 9} ${Y + 14}Z`, '#8fd3ff') : mood === 'worry' ? p('M176 60C166 76 168 86 176 86C184 86 186 76 176 60Z', '#8fd3ff') : mood === 'tired' ? mir(p(`M${X - 17} ${Y - 17}H${X + 17}V${Y - 7}L${X - 17} ${Y + 4}Z`, kind === 'panda' ? k.d : k.c) + ln(`M${X - 13} ${Y + 3}Q${X} ${Y - 5} ${X + 13} ${Y - 6}`, lid, 4.5)) : '')
  };
  const mouthOf = (kind, mood, k) => {
    if (kind === 'owl') return p('M120 112C129 112 133 119 120 134C107 119 111 112 120 112Z', '#ffab2e');
    if (kind === 'penguin') return p('M103 124C112 114 128 114 137 124C130 136 110 136 103 124Z', '#ffab2e') + (mood === 'joy' ? p('M108 131C114 143 126 143 132 131Z', '#c23a4b') : '');
    if (kind === 'duck') return (mood === 'joy' || mood === 'wow' ? p('M98 132C104 152 136 152 142 132Z', '#c23a4b') : '') + p('M92 126C104 112 136 112 148 126C142 138 98 138 92 126Z', '#ff8a2b') + ln('M112 121v1M128 121v1', '#c75c10', 4);
    if (kind === 'elephant') return ln('M120 116C120 140 122 158 140 160C152 161 156 152 152 146', k.d, 27) + ln('M120 114C120 140 122 158 140 160C152 161 156 152 152 146', k.c, 23) + ln('M110 130Q119 134 128 130M111 142Q120 146 130 141', k.d, 3.5) + mir('') + ln('M88 140Q94 148 102 146', INK, 4);
    const dark = kind === 'fox' || kind === 'tiger' ? '#3a2422' : INK;
    const nose = { frog: ln('M113 104v1M127 104v1', k.d, 5), koala: el(120, 124, 14, 19, '#3f4152') + el(115, 115, 4, 5, '#7b7e93'), buffalo: mir(el(104, 134, 6, 5, '#6a5a68')), rabbit: p('M112 119H128C128 126 120 130 120 130S112 126 112 119Z', '#ff7f9b'), cat: p('M112 119H128C128 126 120 130 120 130S112 126 112 119Z', '#d8566f'), monkey: mir(el(115, 118, 3, 2.6, '#8c5638')) }[kind] ?? el(120, 122, 10, 7.5, dark) + el(117, 119.5, 3, 2, '#fff');
    const y = { frog: 124, koala: 146, buffalo: 148, monkey: 128 }[kind] ?? 131, w = kind === 'frog' ? 30 : 13;
    const m = mood === 'joy' ? p(`M${120 - w} ${y}Q120 ${y + 5} ${120 + w} ${y}Q${120 + w - 2} ${y + 22} 120 ${y + 22}Q${122 - w} ${y + 22} ${120 - w} ${y}Z`, '#a82c42') + el(120, y + 17, w * .55, 5, PINK) : mood === 'wow' ? el(120, y + 9, 7, 9, '#a82c42') : mood === 'sleep' ? el(120, y + 8, 5, 4, '#a82c42') : mood === 'oops' ? ln(`M${120 - 10} ${y + 10}Q115 ${y + 4} 120 ${y + 9}T${130} ${y + 8}`, INK, 4.5) : mood === 'tired' ? ln(`M112 ${y + 9}Q120 ${y + 5} 128 ${y + 9}`, INK, 4.5) : mood === 'sad' ? ln(`M110 ${y + 13}Q120 ${y + 4} 130 ${y + 13}`, INK, 4.5) : mood === 'worry' ? ln(`M106 ${y + 9}Q111 ${y + 3} 115 ${y + 9}T124 ${y + 9}T133 ${y + 9}`, INK, 4.5) : mood === 'think' ? ln(`M114 ${y + 9}H128`, INK, 4.5) : ln(kind === 'frog' ? `M88 ${y}Q120 ${y + 22} 152 ${y}` : `M${120 - w} ${y + 3}Q${120 - w / 2} ${y + 13} 120 ${y + 4}Q${120 + w / 2} ${y + 13} ${120 + w} ${y + 3}`, INK, 4.5);
    return m + nose
  };
  const ACC = {
    glasses: (a = '#e8553f') => mir(`<circle cx="94" cy="108" r="21" fill="#fff" fill-opacity=".25" stroke="${a}" stroke-width="6"/>`) + ln('M115 105Q120 101 125 105', a, 6),
    grad: () => p('M74 50C74 66 166 66 166 50V34H74Z', '#35313d') + p('M120 4L196 32L120 60L44 32Z', '#4c4757') + ln('M120 32L172 40V66', '#ffc31f', 4) + el(172, 70, 6, 9, '#ffc31f'),
    beret: () => p('M58 66C46 30 92 14 130 18C172 20 194 42 180 62C150 46 92 48 58 66Z', '#e8553f') + ln('M124 20L128 8', '#b83a28', 7),
    phones: () => ln('M52 100C46 24 194 24 188 100', '#35313d', 10) + mir(`<rect x="36" y="86" width="24" height="42" rx="11" fill="#e8553f"/>`),
    crown: () => p('M82 48L74 8L100 26L120 0L140 26L166 8L158 48Z', '#ffc31f') + el(120, 34, 6, 6, '#e8553f') + mir(el(94, 37, 4, 4, '#fff')),
    party: () => p('M88 50L126 -18L156 48C136 58 106 60 88 50Z', '#e8553f') + ln('M102 28Q124 40 144 24M112 8Q124 14 134 6', '#ffc31f', 6) + el(126, -18, 9, 9, '#ffc31f'),
    helmet: () => p('M50 82C48 18 192 18 190 82Z', '#e8553f') + p('M46 78H194C200 78 200 90 194 90H46C40 90 40 78 46 78Z', '#b83a28') + p('M108 34H132V78H108Z', '#fff'),
    cap: () => p('M58 72C56 22 178 18 184 66Z', '#ffc31f') + p('M150 58C186 52 220 62 222 74C200 80 170 78 146 72Z', '#e09b00') + el(120, 28, 6, 4, '#e09b00'),
    band: () => p('M54 82C78 56 162 56 186 82L189 98C160 70 80 70 51 98Z', '#e8553f'),
    flower: () => [0, 72, 144, 216, 288].map(a => `<ellipse cx="160" cy="44" rx="8" ry="12" fill="#ff8a70" transform="rotate(${a} 160 56)"/>`).join('') + el(160, 56, 7, 7, '#ffc31f'),
    night: () => p('M60 74C62 26 120 8 168 22C200 34 212 62 206 96C194 70 178 58 160 58C126 52 90 56 60 74Z', '#7a6fd0') + el(206, 100, 11, 11, '#fff') + p('M54 80C84 54 150 52 184 72L186 60C150 38 84 42 54 66Z', '#fff')
  };
  const S = '#fff', PROP = {
    pencil: () => `<g transform="rotate(24)">${p('M-9 -62H9V34H-9Z', '#ffc31f')}${p('M-3 -62H3V34H-3Z', '#ffe08a')}${p('M-9 34H9L0 58Z', '#f6cfa4')}${p('M-4 48H4L0 58Z', INK)}${p('M-9 -70H9V-60H-9Z', '#b9b4c0')}${p('M-9 -70C-9 -86 9 -86 9 -70Z', PINK)}</g>`,
    book: () => p('M-36 -24C-22 -32 -8 -30 0 -22C8 -30 22 -32 36 -24V26C22 18 8 20 0 28C-8 20 -22 18 -36 26Z', '#e8553f') + p('M-31 -24C-20 -29 -8 -27 0 -19V22C-8 15 -20 14 -31 19Z', S) + p('M31 -24C20 -29 8 -27 0 -19V22C8 15 20 14 31 19Z', '#f3eef2') + ln('M-24 -12L-8 -9M-24 -2L-8 1M24 -12L8 -9M24 -2L8 1', '#c9bfca', 3),
    bulb: () => p('M0 -36C22 -36 32 -18 26 -2C22 8 14 10 13 20H-13C-14 10 -22 8 -26 -2C-32 -18 -22 -36 0 -36Z', '#ffe06a') + p('M-12 20H12V32C6 38 -6 38 -12 32Z', '#8f8896') + ln('M-7 2L-2 -8L4 0L9 -9', '#e09b00', 4) + ln('M-42 -34L-34 -28M42 -34L34 -28M0 -54V-46', '#ffc31f', 5),
    lens: () => ln('M14 16L36 40', '#74492f', 12) + `<circle r="24" cx="-2" cy="-4" fill="#dff2ff" stroke="#35313d" stroke-width="7"/>` + ln('M-14 -6Q-12 -16 -2 -18', S, 5),
    heart: () => p('M0 32C-50 -2 -36 -36 -16 -34C-6 -33 0 -24 0 -20C0 -24 6 -33 16 -34C36 -36 50 -2 0 32Z', '#f04f4f') + ln('M-22 -16Q-22 -24 -14 -25', S, 5),
    gift: () => `<rect x="-32" y="-12" width="64" height="46" rx="4" fill="#e8553f"/><rect x="-37" y="-24" width="74" height="17" rx="4" fill="#f57a5f"/>` + p('M-7 -24H7V34H-7Z', '#ffc31f') + ln('M0 -26C-26 -52 -36 -28 0 -26C36 -28 26 -52 0 -26', '#ffc31f', 7),
    coin: () => el(0, 3, 29, 29, '#d18f00') + el(0, 0, 29, 29, '#ffc31f') + `<circle r="20" fill="none" stroke="#e09b00" stroke-width="4"/>` + p('M0 -12L4 -4L12 -3L6 3L8 12L0 7L-8 12L-6 3L-12 -3L-4 -4Z', '#fff3c4'),
    clock: () => mir2(ln('M-18 -26L-26 -33', '#35313d', 8)) + `<circle r="28" fill="#fff" stroke="#e8553f" stroke-width="7"/>` + ln('M0 -14V0L10 7', INK, 5),
    trophy: () => ln('M-22 -28C-46 -28 -38 2 -14 2M22 -28C46 -28 38 2 14 2', '#e09b00', 6) + p('M-24 -36H24C24 -4 14 8 0 10C-14 8 -24 -4 -24 -36Z', '#ffc31f') + p('M-5 8H5V24H-5Z', '#e09b00') + p('M-18 22H18V34H-18Z', '#74492f') + ln('M-13 -28V-14', '#fff3c4', 5),
    flag: () => ln('M-14 40V-46', '#74492f', 7) + p('M-12 -46C6 -56 18 -36 40 -46V-12C18 -2 6 -22 -12 -12Z', '#f04f4f'),
    wrench: () => `<g transform="rotate(35)">${p('M-7 -14H7V40C7 48 -7 48 -7 40Z', '#8f98ad')}${p('M-20 -40C-24 -20 -12 -8 0 -8C12 -8 24 -20 20 -40L8 -28V-20H-8V-28Z', '#aab3c8')}</g>`,
    palette: () => p('M-4 -32C28 -34 44 -10 36 8C30 20 18 8 12 16C6 26 14 32 -2 32C-26 32 -38 14 -36 -4C-34 -20 -22 -31 -4 -32Z', '#e9c08f') + el(-18, -6, 7, 7, '#f04f4f') + el(-6, -20, 7, 7, '#ffc31f') + el(14, -18, 7, 7, '#4c9be8') + el(-16, 12, 7, 7, '#55b96a'),
    balloon: () => ln('M0 4C-6 20 6 26 0 44', '#8f8896', 3) + el(0, -36, 28, 34, '#f04f4f') + p('M-6 6L0 -4L6 6Z', '#c23030') + ln('M-14 -42Q-12 -54 -4 -57', '#ffb9c9', 6),
    mic: () => `<g transform="rotate(18)">${p('M-6 0H6L4 42H-4Z', '#35313d')}<circle cy="-12" r="18" fill="#aab3c8"/>${ln('M-14 -16H14M-14 -7H14', '#7b849a', 3)}${p('M-13 2H13V9H-13Z', '#ffc31f')}</g>`,
    laptop: () => `<rect x="-42" y="-34" width="84" height="56" rx="6" fill="#d9dbe6"/><circle cy="-6" r="8" fill="#f04f4f"/>` + p('M-50 22H50L44 32H-44Z', '#b3b7c9'),
    bag: () => ln('M-14 -20V-32H14V-20', '#5a3320', 7) + `<rect x="-36" y="-22" width="72" height="50" rx="7" fill="#a9632f"/>` + p('M-36 -4H36V4H-36Z', '#7d4520') + `<rect x="-7" y="-7" width="14" height="14" rx="3" fill="#ffc31f"/>`,
    board: () => `<rect x="-28" y="-36" width="56" height="74" rx="6" fill="#a9632f"/><rect x="-21" y="-27" width="42" height="59" rx="2" fill="#fff"/><rect x="-12" y="-42" width="24" height="13" rx="4" fill="#8f8896"/>` + ln('M-13 -12L-8 -7L0 -16M-13 8L-8 13L0 4', '#1f9d63', 4) + ln('M8 -10H14M8 10H14', '#c9bfca', 4),
    mug: () => ln('M20 -6C38 -8 38 18 18 16', '#e8553f', 7) + p('M-24 -16H22V16C22 32 -24 32 -24 16Z', '#f57a5f') + ln('M-10 -26Q-16 -34 -10 -42M6 -26Q0 -34 6 -42', '#fff', 5),
    compass: () => `<circle r="29" fill="#fff" stroke="#ffc31f" stroke-width="8"/>` + p('M0 -19L7 0H-7Z', '#f04f4f') + p('M0 19L7 0H-7Z', '#4c4757'),
    map: () => p('M-38 -22L-13 -31L13 -22L38 -31V22L13 31L-13 22L-38 31Z', '#fdeed8') + p('M-13 -31L13 -22V31L-13 22Z', '#f0d5ae') + ln('M-28 12Q-14 -8 0 6T24 -12', '#f04f4f', 4) + ln('M20 -17L28 -7M28 -17L20 -7', '#f04f4f', 4),
    masks: () => `<g transform="translate(-14 -8) rotate(-12)">${p('M-22 -22H22V4C22 24 -22 24 -22 4Z', '#ffc31f')}${ln('M-13 -8H-6M6 -8H13M-10 4Q0 14 10 4', INK, 4)}</g><g transform="translate(18 14) rotate(14)">${p('M-20 -20H20V4C20 22 -20 22 -20 4Z', '#8fb7ee')}${ln('M-12 -7H-6M6 -7H12M-9 8Q0 0 9 8', INK, 4)}</g>`,
    stop: () => ln('M0 20V48', '#8f8896', 7) + p('M-13 -34H13L31 -16V10L13 28H-13L-31 10V-16Z', '#fff') + p('M-11 -30H11L27 -14V8L11 24H-11L-27 8V-14Z', '#e2253f') + p('M-16 -8H16V2H-16Z', '#fff'),
    flask: () => p('M-9 -34H9V-10L28 24C31 32 26 36 20 36H-20C-26 36 -31 32 -28 24L-9 -10Z', '#e8f5ff') + p('M-18 8H18L28 24C31 32 26 36 20 36H-20C-26 36 -31 32 -28 24Z', '#55c98a') + p('M-13 -40H13V-32H-13Z', '#aab3c8') + el(-6, 22, 4, 4, S) + el(8, 28, 3, 3, S),
    globe: () => p('M-16 32H16V38H-16Z', '#74492f') + `<circle r="28" fill="#5ab4ee"/>` + p('M-22 -16C-10 -26 4 -22 2 -12C0 -4 -10 -6 -10 4C-10 12 -20 8 -26 2C-27 -4 -26 -10 -22 -16ZM10 0C20 -4 26 0 26 8C22 20 12 24 8 18C4 12 4 4 10 0Z', '#6cc56b') + ln('M18 -26C34 -12 36 14 14 30', '#ffc31f', 5),
    calc: () => `<rect x="-24" y="-34" width="48" height="68" rx="7" fill="#4c4757"/><rect x="-17" y="-27" width="34" height="16" rx="3" fill="#c9f2d9"/>` + [-12, 0, 12].map(x => [-1, 11, 23].map(y => el(x, y, 4.4, 4.4, x === 12 ? '#ffc31f' : S)).join('')).join(''),
    leaf: () => ln('M0 40V0', '#439a4b', 6) + p('M0 6C-34 6 -36 -20 -34 -30C-12 -30 0 -18 0 6Z', '#6cc56b') + p('M0 -2C30 -2 36 -24 34 -36C12 -36 0 -22 0 -2Z', '#8bd97b'),
    key: () => `<circle cy="-20" r="15" fill="none" stroke="#ffc31f" stroke-width="9"/>` + ln('M0 -4V34M0 22H12M0 34H12', '#ffc31f', 9),
    box: () => p('M-36 -8H36V34H-36Z', '#d59a65') + p('M-36 -8L-50 -24L-10 -20L0 -8L10 -20L50 -24L36 -8Z', '#eebd8a') + p('M-7 6H7V18H-7Z', '#fff'),
    chat: () => p('M-38 -32H38C44 -32 44 14 38 14H4L-12 32V14H-38C-44 14 -44 -32 -38 -32Z', S) + mir2(el(-18, -9, 5, 5, '#f04f4f')) + el(0, -9, 5, 5, '#f04f4f')
  };
  function mir2(s) { return s + `<g transform="scale(-1 1)">${s}</g>` }
  /* tay trái, tay phải, chỗ đặt đồ vật [x, y, tỉ lệ] */
  const POSE = { down: ['M84 188Q66 202 66 222', 'M156 188Q174 202 174 222', [120, 214, .9]], wave: ['M84 188Q66 202 66 222', 'M156 190Q198 186 204 146', [52, 206, .9]], up: ['M84 190Q42 186 36 146', 'M156 190Q198 186 204 146', [204, 128, .95]], hold: ['M84 188Q66 218 98 220', 'M156 188Q174 218 142 220', [120, 206, .95]], side: ['M84 188Q66 202 66 222', 'M156 190Q180 204 198 196', [202, 186, 1]], think: ['M84 188Q66 202 66 222', 'M156 192Q186 196 150 166', [54, 206, .9]] };
  const HANG = { pencil: 1, flag: 1, balloon: 1, stop: 1 };
  return Object.assign((kind, o = {}) => {
    const k = K[kind], mood = o.mood || 'happy', bird = kind === 'owl' || kind === 'penguin' || kind === 'duck', arm = o.shirt || (bird || kind === 'panda' ? k.d : k.c), dark = kind === 'panda';
    const front = kind === 'dog' || kind === 'gold' ? ears(k) : '';
    const head = `<g class="hd">${(back[kind] || (() => ''))(k)}${p(SKULL, k.c)}${patch[kind](k)}${p('M56 128C66 156 94 165 120 165C146 165 174 156 184 128C172 148 148 156 120 156C92 156 68 148 56 128Z', '#2b0f1e1f')}${front}${ln('M78 76Q88 60 106 55', '#ffffff55', 7)}${mir(el(kind === 'panda' ? 70 : 69, 131, 10, 7, '#ff7f9b99'))}${mouthOf(kind, mood, k)}${eyesOf(kind, mood, k)}${o.acc ? ACC[o.acc]() : ''}</g>`;
    const lab = o.label ? `role="img" aria-label="${o.label}"` : 'aria-hidden="true"';
    if (o.head) return `<svg class="mas" viewBox="${{ rabbit: "-6 -38 252 214", deer: "-6 -12 252 190", buffalo: "-2 -10 244 188", elephant: "-8 10 256 180", owl: "14 6 212 172", lion: "14 6 212 180" }[kind] || "14 16 212 164"}" ${lab}>${head}</svg>`;
    const pose = POSE[o.pose || (o.prop ? 'side' : 'down')], [px, py, ps] = pose[2];
    const tail = { dog: ln('M166 226Q204 226 206 196', k.c, 15), gold: ln('M166 226Q204 226 206 196', k.c, 15), cat: ln('M164 236Q214 240 206 196Q202 182 214 176', k.c, 13), fox: p('M160 238C190 262 228 232 214 186C200 200 168 200 160 238Z', k.c) + p('M214 186C203 196 200 197 192 202C200 212 212 216 219 212C221 204 218 194 214 186Z', k.b), tiger: ln('M164 236Q208 240 206 200', k.c, 13) + ln('M190 234L186 224M206 214H196', k.d, 6), lion: ln('M164 236Q206 238 206 204', k.c, 10) + el(206, 198, 11, 14, k.d), monkey: ln('M164 238Q216 244 210 208Q204 190 192 204', k.c, 10), rabbit: el(176, 232, 14, 14, k.d) }[kind] || '';
    const feet = bird ? mir(el(96, 258, 21, 9, '#ff8a2b')) : mir(el(95, 256, 22, 12, dark ? k.d : k.d)), shirt = o.shirt ? p('M120 150C155 150 170 184 173 214C173 224 171 230 169 235C140 246 100 246 71 235C69 230 67 224 67 214C70 184 85 150 120 150Z', o.shirt) + p('M71 224C100 236 140 236 171 224C171 229 170 232 169 235C140 246 100 246 71 235C70 232 69 229 71 224Z', '#00000022') : el(120, 218, 34, 32, k.b);
    const arms = `${ln(pose[0], arm, 23)}<g class="arm">${ln(pose[1], arm, 23)}${o.shirt ? ln(pose[1].replace(/^M[\d.]+ [\d.]+Q[\d.]+ [\d.]+ ([\d.]+ [\d.]+)$/, 'M$1h.1'), dark ? k.d : k.c, 25) : ''}</g>${o.shirt ? ln(pose[0].replace(/^M[\d.]+ [\d.]+Q[\d.]+ [\d.]+ ([\d.]+ [\d.]+)$/, 'M$1h.1'), dark ? k.d : k.c, 25) : ''}`;
    const prop = o.prop ? `<g transform="translate(${px} ${py - (HANG[o.prop] ? 14 : 0)}) scale(${ps})">${PROP[o.prop]()}</g>` : '';
    const z = mood === 'sleep' ? `<g fill="none" stroke="#7a6fd0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M204 26H220L204 44H220"/><path d="M230 -8H244L230 8H244"/></g>` : '';
    return `<svg class="mas ${o.live ? 'live' : ''}" viewBox="-4 -40 264 312" ${lab}>${el(120, 262, 74, 9, '#2b0f1e26')}${tail}${feet}${p('M120 150C158 150 174 186 174 218C174 246 154 259 120 259C86 259 66 246 66 218C66 186 82 150 120 150Z', dark ? k.d : k.c)}${dark && !o.shirt ? el(120, 222, 40, 32, k.b) : shirt}${arms}${el(120, 164, 42, 8, '#2b0f1e2e')}${head}${o.scarf ? p('M74 156C96 172 144 172 166 156L170 170C146 188 94 188 70 170Z', o.scarf) + p('M140 174L160 170L166 208L146 212Z', o.scarf) + p('M147 206L165 202L166 208L146 212Z', '#ffffff66') : ''}${prop}${z}</svg>`
  }, { K, PROP, ACC, h: { el, p, ln, mir } })
})();

/* 16 kiểu tính cách, 16 bạn đồng hành */
const CAST = {
  INTJ: ['owl', { prop: 'map', acc: 'glasses' }], INTP: ['cat', { prop: 'bulb', mood: 'think', shirt: '#3f5fa8' }], ENTJ: ['lion', { prop: 'flag', acc: 'crown' }], ENTP: ['fox', { prop: 'chat', mood: 'joy', shirt: '#2f8f8a' }],
  INFJ: ['deer', { prop: 'leaf', mood: 'calm', scarf: '#e8553f' }], INFP: ['rabbit', { prop: 'heart', acc: 'flower', shirt: '#8fb7ee' }], ENFJ: ['gold', { prop: 'heart', pose: 'wave', mood: 'joy', scarf: '#e8553f' }], ENFP: ['duck', { prop: 'balloon', pose: 'up', mood: 'joy' }],
  ISTJ: ['buffalo', { prop: 'clock', shirt: '#2f7d5b' }], ISFJ: ['bear', { prop: 'mug', mood: 'calm', scarf: '#ffc31f' }], ESTJ: ['tiger', { prop: 'board', shirt: '#35518f' }], ESFJ: ['elephant', { prop: 'gift', shirt: '#ffc31f' }],
  ISTP: ['panda', { prop: 'wrench', acc: 'cap' }], ISFP: ['koala', { prop: 'palette', acc: 'beret' }], ESTP: ['frog', { acc: 'phones', pose: 'up', mood: 'joy' }], ESFP: ['monkey', { prop: 'mic', acc: 'party', mood: 'joy', shirt: '#e8553f' }]
};
const pal = (code, o = {}) => M(CAST[code][0], { ...CAST[code][1], ...o });
/* Bạn đồng hành của từng bài và từng môn */
const ACTOR = {
  mbti: ['monkey', { prop: 'masks', mood: 'joy' }], enneagram: ['fox', { prop: 'compass' }], disc: ['tiger', { prop: 'chat', shirt: '#35518f' }], 'big-five': ['cat', { prop: 'lens', mood: 'wow' }], hexaco: ['deer', { prop: 'heart', scarf: '#ffc31f' }], 'huong-noi-ngoai': ['koala', { acc: 'phones', mood: 'calm' }],
  iq: ['owl', { prop: 'bulb', acc: 'grad' }], eq: ['rabbit', { prop: 'heart', mood: 'joy' }], via: ['lion', { prop: 'trophy', mood: 'joy' }], holland: ['bear', { prop: 'bag', shirt: '#35518f' }], onet: ['penguin', { prop: 'laptop', pose: 'hold' }],
  'phq-9': ['bear', { prop: 'mug', mood: 'sad', scarf: '#8fb7ee' }], 'gad-7': ['cat', { mood: 'worry', scarf: '#8fb7ee' }], 'dass-21': ['panda', { mood: 'tired' }],
  'Toán': ['owl', { prop: 'calc', acc: 'glasses' }], 'Ngữ văn': ['rabbit', { prop: 'book' }], 'Tiếng Anh': ['fox', { prop: 'chat', shirt: '#35518f' }], 'Lịch sử': ['tiger', { prop: 'flag' }], 'Địa lí': ['penguin', { prop: 'globe' }], 'Sinh học': ['frog', { prop: 'leaf' }], 'Hoá học': ['cat', { prop: 'flask', acc: 'glasses' }], 'Vật lí': ['monkey', { prop: 'bulb' }], 'Tin học': ['panda', { prop: 'laptop', pose: 'hold' }], 'Kinh tế pháp luật': ['lion', { prop: 'board' }], 'Tiếng Việt': ['duck', { prop: 'book' }],
  'Triết học Mác – Lênin': ['deer', { prop: 'book', mood: 'think' }], 'Kinh tế vi mô': ['fox', { prop: 'coin' }], 'Marketing căn bản': ['monkey', { prop: 'mic' }], 'Nguyên lý kế toán': ['owl', { prop: 'calc' }], 'Pháp luật đại cương': ['lion', { prop: 'board', shirt: '#35518f' }], 'Mạng máy tính': ['panda', { prop: 'laptop', pose: 'hold' }], 'Giải phẫu cơ sở': ['bear', { prop: 'heart' }], 'Xác suất thống kê': ['elephant', { prop: 'calc' }], 'Tâm lý học đại cương': ['koala', { prop: 'chat' }],
  'Tiếng Nhật': ['cat', { prop: 'book', acc: 'band' }], 'Tiếng Hàn': ['tiger', { prop: 'heart' }], 'Tiếng Trung': ['panda', { prop: 'book' }], 'Luật giao thông': ['buffalo', { prop: 'stop', acc: 'helmet' }], 'Biển báo': ['buffalo', { prop: 'stop', acc: 'helmet' }]
};
const actor = (q, o = {}) => { const [k, d] = ACTOR[q.id] || ACTOR[q.subject] || ['dog', { prop: 'pencil' }]; return M(k, { ...d, ...o }) };
