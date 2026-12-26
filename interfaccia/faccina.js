/* Motore delle faccine: dai tratti al disegno, dal disegno al nome del file.
   Si carica nel browser come `Faccina` e nei test con require(). */
(function (radice, crea) {
  if (typeof module === "object" && module.exports) module.exports = crea();
  else radice.Faccina = crea();
})(this, function () {
  "use strict";

  // Le opzioni si aggiungono solo in coda: l'indice è scritto nel nome del file.
  const TRATTI = [
    { id: "viso", nome: "Viso", opzioni: ["Tondo", "Squadrato", "Uovo", "Patata", "Fantasmino", "Gatto"] },
    { id: "occhi", nome: "Occhi", opzioni: ["Tondi", "Spaiati", "Felici", "Occhiolino", "Ciclope", "A stella"] },
    { id: "bocca", nome: "Bocca", opzioni: ["Sorriso", "Linguaccia", "Stupore", "Dentoni", "Baffi", "Denti da vampiro"] },
    { id: "cima", nome: "Accessorio o capelli", opzioni: ["Ciuffo", "Cresta", "Cappello", "Antenne", "Corona", "Occhiali", "Fiore", "Elica"] },
  ];
  const COLORI = ["viso", "sfondo", "accessorio"];

  const faccia = (viso, occhi, bocca, cima, v, s, a) => ({ viso, occhi, bocca, cima, colori: { viso: v, sfondo: s, accessorio: a } });
  const PARTENZA = {
    "project-manager": faccia(0, 0, 0, 4, "#ffd23f", "#3b5bdb", "#ff922b"),
    "product-manager": faccia(3, 1, 1, 3, "#8ce99a", "#e8590c", "#be4bdb"),
    architect: faccia(1, 3, 0, 5, "#ffc9a3", "#6d4aa8", "#15c2a6"),
    developer: faccia(2, 2, 3, 1, "#99e9f2", "#8f5a2e", "#ffe600"),
    qa: faccia(0, 1, 2, 5, "#ffb3c7", "#0b7285", "#e03131"),
    reviewer: faccia(1, 0, 2, 0, "#d0bfff", "#2f9e44", "#5f3dc4"),
    devops: faccia(2, 3, 1, 2, "#ffa94d", "#c2255c", "#1c7ed6"),
  };

  // Le faccine pronte da scegliere nella finestra dell'agente: le 7 di partenza e altre 11.
  const GALLERIA = [
    ...Object.values(PARTENZA),
    faccia(4, 4, 2, 3, "#ffffff", "#343a9e", "#ff922b"),
    faccia(5, 2, 0, 6, "#ffa94d", "#0b7285", "#ff6b8b"),
    faccia(1, 5, 0, 4, "#74c0fc", "#c2255c", "#ffe600"),
    faccia(0, 4, 3, 7, "#a9e34b", "#5f3dc4", "#ff922b"),
    faccia(2, 0, 4, 2, "#ffc9a3", "#1864ab", "#495057"),
    faccia(3, 2, 5, 1, "#d8f5a2", "#862e9c", "#ff922b"),
    faccia(4, 0, 1, 7, "#e7f5ff", "#e8590c", "#15c2a6"),
    faccia(5, 5, 5, 2, "#ced4da", "#2b2350", "#e03131"),
    faccia(0, 3, 4, 0, "#ffe066", "#e03131", "#6b3f24"),
    faccia(1, 1, 5, 3, "#b2f2bb", "#343a40", "#be4bdb"),
    faccia(3, 5, 1, 6, "#ffdeeb", "#2f9e44", "#1c7ed6"),
  ];

  // Per chi non vede il disegno, per esempio «Viso tondo, occhi felici, linguaccia, corona».
  function descrizione(f) {
    const [viso, occhi, bocca, cima] = TRATTI.map((t) => t.opzioni[f[t.id]].toLowerCase());
    return `Viso ${viso}, occhi ${occhi}, ${bocca}, ${cima}`;
  }

  const nomeFile = (f) => `faccina-1-${TRATTI.map((t) => f[t.id].toString(36)).join("")}-${COLORI.map((c) => f.colori[c].slice(1)).join("-")}.png`;

  function daNome(file) {
    const m = /^faccina-1-([0-9a-z]{4})-([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})\.png$/.exec(file);
    if (!m) return null;
    const indici = [...m[1]].map((c) => parseInt(c, 36));
    if (indici.some((n, i) => n >= TRATTI[i].opzioni.length)) return null;
    const [viso, occhi, bocca, cima] = indici;
    return faccia(viso, occhi, bocca, cima, `#${m[2]}`, `#${m[3]}`, `#${m[4]}`);
  }

  // Colori per «A caso»: visi chiari, così occhi e bocca restano leggibili, su fondi vivaci.
  const TAVOLOZZA = {
    viso: ["#ffd23f", "#8ce99a", "#ffc9a3", "#99e9f2", "#ffb3c7", "#d0bfff", "#ffa94d"],
    sfondo: ["#3b5bdb", "#e8590c", "#6d4aa8", "#0b7285", "#2f9e44", "#c2255c", "#8f5a2e"],
    accessorio: ["#ff922b", "#be4bdb", "#15c2a6", "#ffe600", "#e03131", "#1c7ed6"],
  };

  function aCaso(caso = Math.random) {
    const uno = (n) => Math.floor(caso() * n);
    const [viso, occhi, bocca, cima] = TRATTI.map((t) => uno(t.opzioni.length));
    return faccia(viso, occhi, bocca, cima, ...COLORI.map((c) => TAVOLOZZA[c][uno(TAVOLOZZA[c].length)]));
  }

  /* Disegno su griglia 256×256. I tracciati usano solo M, L, C, Q e Z con
     coordinate assolute: così si possono spostare e ruotare come semplici punti. */
  const SCURO = "#2a1b33";
  const BIANCO = "#ffffff";
  const LINGUA = "#ff6b8b";
  const BOCCA = "#5c1a33";
  const GUANCE = "rgba(255,85,140,0.7)";
  const LUCE = "rgba(255,255,255,0.45)";
  const BORDO = 7;

  const piena = (d, riempi, spessore = BORDO) => ({ d, riempi, tratto: SCURO, spessore });
  const linea = (d, spessore = 9, tratto = SCURO) => ({ d, tratto, spessore });
  const macchia = (d, riempi) => ({ d, riempi });

  function ellisse(x, y, rx, ry = rx) {
    const k = 0.5523;
    const a = rx * k;
    const b = ry * k;
    return `M${x} ${y - ry}C${x + a} ${y - ry} ${x + rx} ${y - b} ${x + rx} ${y}C${x + rx} ${y + b} ${x + a} ${y + ry} ${x} ${y + ry}` +
      `C${x - a} ${y + ry} ${x - rx} ${y + b} ${x - rx} ${y}C${x - rx} ${y - b} ${x - a} ${y - ry} ${x} ${y - ry}Z`;
  }

  // Porta un tracciato disegnato attorno a (0,0) nel punto (x,y), ruotato di `gradi`.
  function sposta(d, x, y, gradi = 0) {
    const r = (gradi * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const tondo = (n) => Math.round(n * 10) / 10;
    return d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, u, v) => `${tondo(x + u * c - v * s)} ${tondo(y + u * s + v * c)}`);
  }

  /* `cima` è il punto più alto della testa, `lati` i suoi bordi all'altezza degli occhi,
     `extra` ciò che solo quella forma ha in più. */
  const VISI = [
    { cima: 64, lati: [37, 219], d: ellisse(128, 146, 91, 82) },
    { cima: 66, lati: [40, 216], d: "M96 66L160 66C199 66 216 85 216 122L216 172C216 210 197 228 160 228L96 228C59 228 40 210 40 172L40 122C40 85 57 66 96 66Z" },
    { cima: 57, lati: [51, 205], d: "M128 57C176 57 214 112 214 156C214 204 178 231 128 231C78 231 42 204 42 156C42 112 80 57 128 57Z" },
    { cima: 66, lati: [46, 209], d: "M118 67C150 56 192 68 200 100C206 124 228 140 220 176C212 218 172 234 134 225C102 219 64 231 42 196C25 164 52 148 48 120C48 82 82 78 118 67Z" },
    { cima: 58, lati: [50, 206], d: "M128 58C176 58 206 96 206 146L206 214Q196 230 180 224Q167 212 154 224Q141 236 128 227Q115 236 102 224Q89 212 76 224Q60 230 50 214L50 146C50 96 80 58 128 58Z" },
    {
      cima: 70,
      lati: [39, 217],
      d: "M128 70C145 70 159 72 171 77L200 44Q209 35 212 50L215 112C220 124 222 137 222 150C222 198 180 230 128 230C76 230 34 198 34 150C34 137 36 124 41 112L44 50Q47 35 56 44L85 77C97 72 111 70 128 70Z",
      extra: [
        macchia("M181 76L202 50L204 96Z", GUANCE), macchia("M75 76L54 50L52 96Z", GUANCE),
        linea("M56 168L20 161", 4), linea("M56 180L20 186", 4), linea("M200 168L236 161", 4), linea("M200 180L236 186", 4),
      ],
    },
  ];
  const OCCHI_Y = 128;
  const BOCCA_Y = 180;
  const SX = 96;
  const DX = 160;

  // Un occhio: bianco, pupilla spostata di (px,py) e riflesso.
  const occhio = (x, y, r, pr, px = 0, py = 0) => [
    piena(ellisse(x, y, r), BIANCO),
    macchia(ellisse(x + px, y + py, pr), SCURO),
    macchia(ellisse(x + px + pr * 0.35, y + py - pr * 0.4, pr * 0.34), BIANCO),
  ];
  const arco = (x, y) => linea(`M${x - 23} ${y + 8}Q${x} ${y - 30} ${x + 23} ${y + 8}`, 11);

  // Stella a cinque punte, con la prima rivolta in alto.
  const stella = (x, y, r) => `M${Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    const l = i % 2 ? r * 0.48 : r;
    return `${Math.round((x + l * Math.sin(a)) * 10) / 10} ${Math.round((y - l * Math.cos(a)) * 10) / 10}`;
  }).join("L")}Z`;

  const OCCHI = [
    () => [...occhio(SX, OCCHI_Y, 28, 15, 3, 3), ...occhio(DX, OCCHI_Y, 28, 15, -3, 3)],
    () => [...occhio(SX - 2, OCCHI_Y - 2, 31, 12, 9, 7), ...occhio(DX + 2, OCCHI_Y + 2, 22, 13, -4, -4)],
    () => [arco(SX, OCCHI_Y), arco(DX, OCCHI_Y)],
    () => [...occhio(SX, OCCHI_Y, 29, 16, 3, 2), linea(`M${DX + 19} ${OCCHI_Y - 17}L${DX - 17} ${OCCHI_Y}L${DX + 19} ${OCCHI_Y + 15}`, 11)],
    () => [...occhio(128, OCCHI_Y - 5, 41, 22, 0, 4), linea(`M94 ${OCCHI_Y - 49}Q128 ${OCCHI_Y - 66} 162 ${OCCHI_Y - 49}`, 9)],
    () => [SX - 2, DX + 2].flatMap((x) => [
      piena(stella(x, OCCHI_Y, 33), "#ffe600", 6),
      macchia(ellisse(x, OCCHI_Y + 2, 8), SCURO),
      macchia(ellisse(x + 3, OCCHI_Y - 1, 3), BIANCO),
    ]),
  ];

  const BOCCHE = [
    (y) => [
      piena(`M84 ${y - 10}Q128 ${y + 2} 172 ${y - 10}C169 ${y + 22} 152 ${y + 37} 128 ${y + 37}C104 ${y + 37} 87 ${y + 22} 84 ${y - 10}Z`, BOCCA),
      macchia(`M104 ${y + 28}C108 ${y + 13} 124 ${y + 13} 128 ${y + 22}C132 ${y + 13} 148 ${y + 13} 152 ${y + 28}C140 ${y + 37} 116 ${y + 37} 104 ${y + 28}Z`, LINGUA),
    ],
    (y) => [
      piena(`M110 ${y + 4}C106 ${y + 30} 112 ${y + 41} 132 ${y + 41}C152 ${y + 41} 157 ${y + 26} 152 ${y + 1}Z`, LINGUA, 6),
      linea(`M132 ${y + 12}L132 ${y + 27}`, 4, "#c2305a"),
      linea(`M86 ${y - 8}Q128 ${y + 24} 170 ${y - 8}`, 10),
    ],
    (y) => [
      piena(ellisse(128, y + 10, 23, 28), BOCCA),
      macchia(`M110 ${y + 27}C113 ${y + 12} 143 ${y + 12} 146 ${y + 27}C137 ${y + 37} 119 ${y + 37} 110 ${y + 27}Z`, LINGUA),
    ],
    (y) => [
      piena(`M108 ${y + 6}L128 ${y + 8}L127 ${y + 32}Q126 ${y + 37} 119 ${y + 36}L113 ${y + 35}Q107 ${y + 34} 107 ${y + 29}Z`, BIANCO, 6),
      piena(`M128 ${y + 8}L148 ${y + 6}L149 ${y + 29}Q149 ${y + 34} 143 ${y + 35}L137 ${y + 36}Q130 ${y + 37} 129 ${y + 32}Z`, BIANCO, 6),
      linea(`M84 ${y - 8}Q128 ${y + 24} 172 ${y - 8}`, 10),
    ],
    (y) => [
      linea(`M108 ${y + 22}Q128 ${y + 40} 148 ${y + 22}`, 9),
      piena(`M128 ${y - 10}C140 ${y - 22} 160 ${y - 16} 167 ${y - 3}C174 ${y + 8} 186 ${y + 3} 188 ${y - 10}C200 ${y + 14} 180 ${y + 28} 160 ${y + 22}C146 ${y + 19} 134 ${y + 10} 128 ${y + 6}` +
        `C122 ${y + 10} 110 ${y + 19} 96 ${y + 22}C76 ${y + 28} 56 ${y + 14} 68 ${y - 10}C70 ${y + 3} 82 ${y + 8} 89 ${y - 3}C96 ${y - 16} 116 ${y - 22} 128 ${y - 10}Z`, "#6b3f24", 6),
    ],
    (y) => [
      piena(`M82 ${y - 8}Q128 ${y + 4} 174 ${y - 8}C168 ${y + 20} 152 ${y + 33} 128 ${y + 33}C104 ${y + 33} 88 ${y + 20} 82 ${y - 8}Z`, BOCCA),
      piena(`M97 ${y - 3}L119 ${y}L108 ${y + 26}Z`, BIANCO, 4),
      piena(`M137 ${y}L159 ${y - 3}L148 ${y + 26}Z`, BIANCO, 4),
    ],
  ];

  // Ciò che sta in testa: il tracciato nasce attorno a (0,0), il punto più alto del viso.
  const CIME = [
    (v, colore) => [
      piena(sposta("M-22 13C-36 -3 -48 -11 -58 -7C-52 -27 -28 -32 -13 -19C-18 -40 5 -52 29 -45C16 -39 12 -31 14 -21C25 -36 49 -32 54 -12C42 -20 29 -13 23 13Q0 5 -22 13Z", 128, v.cima), colore),
    ],
    (v, colore) => [
      piena(sposta("M-52 24L-58 -8L-34 -4L-33 -37L-11 -18L4 -45L17 -18L39 -36L36 -4L60 -7L52 24Q0 -4 -52 24Z", 128, v.cima), colore),
    ],
    (v, colore) => {
      const su = (d) => sposta(d, 133, v.cima + 8, 9);
      return [
        piena(su("M-33 2L-29 -43Q0 -54 29 -43L33 2Z"), colore),
        macchia(su("M-31 -17Q0 -10 31 -17L32 -4Q0 4 -32 -4Z"), BIANCO),
        piena(su("M-54 0C-54 -11 -36 -5 0 -5C36 -5 54 -11 54 0C54 13 30 17 0 17C-30 17 -54 13 -54 0Z"), colore),
        macchia(su("M-22 -39Q-16 -42 -12 -42L-14 -22L-23 -21Z"), LUCE),
      ];
    },
    (v, colore) => {
      // Le uova sono alte: le palline non salgono oltre il cerchio.
      const y = Math.max(v.cima - 34, 30);
      const gambo = (d) => [linea(d, 13), linea(d, 6, colore)];
      return [
        ...gambo(`M108 ${v.cima + 8}C110 ${v.cima - 14} 82 ${y + 30} 82 ${y}`),
        ...gambo(`M148 ${v.cima + 8}C146 ${v.cima - 14} 174 ${y + 30} 174 ${y}`),
        piena(ellisse(82, y, 14), colore), piena(ellisse(174, y, 14), colore),
        macchia(ellisse(87, y - 5, 4.5), BIANCO), macchia(ellisse(179, y - 5, 4.5), BIANCO),
      ];
    },
    (v, colore) => {
      const su = (d) => sposta(d, 128, v.cima + 6, -6);
      return [
        piena(su("M-44 12L-52 -34L-24 -16L0 -45L24 -16L52 -34L44 12Q0 -2 -44 12Z"), colore),
        piena(su(ellisse(-52, -36, 7)), BIANCO, 5), piena(su(ellisse(0, -47, 7)), BIANCO, 5), piena(su(ellisse(52, -36, 7)), BIANCO, 5),
        piena(su(ellisse(0, -12, 8)), "#ff4d6d", 4), piena(su(ellisse(-25, -7, 5)), "#4dd4ff", 4), piena(su(ellisse(25, -7, 5)), "#4dd4ff", 4),
      ];
    },
    (v, colore) => {
      const y = OCCHI_Y;
      const [sx, dx] = v.lati;
      const montatura = [
        ellisse(SX - 2, y, 33.5), ellisse(DX + 2, y, 33.5),
        `M${SX + 29} ${y - 9}Q128 ${y - 19} ${DX - 29} ${y - 9}`,
        `M${SX - 35} ${y - 6}L${sx} ${y - 12}`, `M${DX + 35} ${y - 6}L${dx} ${y - 12}`,
      ];
      const ciocca = `M126 ${v.cima}C122 ${v.cima - 24} 142 ${v.cima - 34} 152 ${v.cima - 22}`;
      return [linea(ciocca, 8), ...montatura.map((d) => linea(d, 15)), ...montatura.map((d) => linea(d, 7, colore))];
    },
    (v, colore) => {
      // Come per le antenne: sulle teste alte il fiore non sale oltre il cerchio.
      const x = 154;
      const y = Math.max(v.cima - 22, 40);
      const gambo = `M128 ${v.cima + 6}Q128 ${y + 4} ${x} ${y}`;
      const petali = [0, 60, 120, 180, 240, 300].map((g) => piena(sposta(ellisse(0, -17, 11, 14), x, y, g), colore, 5));
      return [
        linea(gambo, 13), linea(gambo, 6, "#37b24d"),
        piena(sposta("M0 0C-8 -18 -30 -18 -36 -7C-28 6 -10 8 0 0Z", 130, v.cima - 2, 8), "#37b24d", 5),
        ...petali,
        piena(ellisse(x, y, 11), "#ffd23f", 5),
      ];
    },
    (v, colore) => {
      const su = (d) => sposta(d, 128, v.cima + 6);
      const calotta = su("M-50 18C-50 -12 -28 -27 0 -27C28 -27 50 -12 50 18Q0 0 -50 18Z");
      return [
        piena(calotta, colore),
        macchia(su("M-17 7C-17 -10 -10 -24 0 -24C10 -24 17 -10 17 7Q0 5 -17 7Z"), BIANCO),
        linea(calotta, BORDO),
        linea(su("M0 -27L0 -43"), 7),
        piena(su(ellisse(-22, -44, 22, 9)), "#ff4d6d", 5), piena(su(ellisse(22, -44, 22, 9)), "#4dd4ff", 5),
        piena(su(ellisse(0, -44, 7)), "#ffd23f", 5),
      ];
    },
  ];

  function parti(f) {
    const v = VISI[f.viso];
    const luce = sposta(ellisse(0, 0, 15, 8), 80, v.cima + 30, -38);
    return [
      macchia("M0 0L256 0L256 256L0 256Z", f.colori.sfondo),
      macchia(v.d, f.colori.viso),
      macchia(luce, LUCE),
      linea(v.d, BORDO),
      macchia(ellisse(68, 167, 15, 10), GUANCE),
      macchia(ellisse(188, 167, 15, 10), GUANCE),
      ...(v.extra || []),
      ...OCCHI[f.occhi](),
      ...BOCCHE[f.bocca](BOCCA_Y),
      ...CIME[f.cima](v, f.colori.accessorio),
    ];
  }

  function png(f) {
    const tela = document.createElement("canvas");
    tela.width = tela.height = 256;
    const c = tela.getContext("2d");
    c.lineCap = c.lineJoin = "round";
    for (const p of parti(f)) {
      const forma = new Path2D(p.d);
      if (p.riempi) {
        c.fillStyle = p.riempi;
        c.fill(forma);
      }
      if (p.tratto) {
        c.strokeStyle = p.tratto;
        c.lineWidth = p.spessore;
        c.stroke(forma);
      }
    }
    return tela.toDataURL("image/png");
  }

  return { TRATTI, PARTENZA, GALLERIA, descrizione, nomeFile, daNome, aCaso, parti, png };
});
