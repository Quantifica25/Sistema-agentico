/* Motore delle faccine: dai tratti al disegno, dal disegno al nome del file.
   Si carica nel browser come `Faccina` e nei test con require(). */
(function (radice, crea) {
  if (typeof module === "object" && module.exports) module.exports = crea();
  else radice.Faccina = crea();
})(this, function () {
  "use strict";

  // Le opzioni si aggiungono solo in coda: l'indice è scritto nel nome del file.
  const TRATTI = [
    { id: "viso", nome: "Viso", opzioni: ["Tondo", "Squadrato", "Uovo", "Patata", "Fantasmino", "Gatto", "Ovale", "Rotondo", "Deciso"] },
    { id: "occhi", nome: "Occhi", opzioni: ["Tondi", "Spaiati", "Felici", "Occhiolino", "Ciclope", "A stella", "Sereni", "Sorridenti", "Con ciglia"] },
    { id: "bocca", nome: "Bocca", opzioni: ["Sorriso", "Linguaccia", "Stupore", "Dentoni", "Baffi", "Denti da vampiro", "Sorriso lieve", "Sorriso aperto", "Barba corta"] },
    { id: "cima", nome: "Accessorio o capelli", opzioni: ["Ciuffo", "Cresta", "Cappello", "Antenne", "Corona", "Occhiali", "Fiore", "Elica",
      "Capelli corti", "Capelli con la riga", "Capelli lunghi", "Caschetto", "Capelli ricci", "Chignon", "Capelli brizzolati", "Capelli mossi"] },
    { id: "mestiere", nome: "Mestiere", opzioni: ["Nessuno", "Supervisore", "Product manager", "Architetto", "Sviluppatore", "Collaudatore", "Revisore", "DevOps"] },
  ];
  const COLORI = ["viso", "sfondo", "accessorio"];
  // Le opzioni dei primi 4 tratti che esistevano con i nomi `faccina-1-`: quei disegni non cambiano.
  const PRIME = [6, 6, 6, 8];

  const faccia = (viso, occhi, bocca, cima, mestiere, v, s, a) =>
    ({ viso, occhi, bocca, cima, mestiere, colori: { viso: v, sfondo: s, accessorio: a } });
  const PARTENZA = {
    "project-manager": faccia(6, 6, 6, 13, 1, "#e8b48a", "#3b5bdb", "#ff922b"),
    "product-manager": faccia(7, 6, 7, 12, 2, "#96603f", "#e8590c", "#7048e8"),
    architect: faccia(8, 6, 8, 8, 3, "#f6d3b3", "#6d4aa8", "#ffd23f"),
    developer: faccia(6, 6, 6, 9, 4, "#f2c29b", "#8f5a2e", "#15c2a6"),
    qa: faccia(7, 8, 6, 11, 5, "#d9a066", "#0b7285", "#ff6b6b"),
    reviewer: faccia(8, 6, 6, 14, 6, "#f0c8a8", "#2f9e44", "#2b2350"),
    devops: faccia(6, 6, 7, 10, 7, "#b57a50", "#c2255c", "#ffd23f"),
  };

  // Le faccine pronte da scegliere nella finestra dell'agente: le 7 dei mestieri e altre 11.
  const GALLERIA = [
    ...Object.values(PARTENZA),
    faccia(7, 7, 6, 15, 1, "#f6d3b3", "#1864ab", "#15c2a6"),
    faccia(6, 8, 6, 10, 2, "#f2c29b", "#0b7285", "#c2255c"),
    faccia(7, 6, 6, 13, 3, "#8d5a3b", "#1c7ed6", "#ff922b"),
    faccia(8, 7, 7, 12, 4, "#c98d62", "#5f3dc4", "#ff922b"),
    faccia(6, 6, 8, 9, 5, "#8d5a3b", "#e8590c", "#ffd23f"),
    faccia(6, 8, 7, 11, 0, "#f6d3b3", "#2f9e44", "#e8590c"),
    faccia(8, 6, 8, 12, 0, "#6f4430", "#ffa94d", "#1864ab"),
    faccia(7, 7, 7, 13, 0, "#f2c29b", "#c2255c", "#15c2a6"),
    faccia(6, 6, 6, 14, 0, "#c98d62", "#495057", "#74c0fc"),
    faccia(7, 8, 7, 10, 0, "#e8b48a", "#6d4aa8", "#ffd23f"),
    faccia(8, 7, 6, 8, 0, "#ffdbc0", "#0b7285", "#e03131"),
  ];

  // Per chi non vede il disegno, per esempio «Viso tondo, occhi felici, linguaccia, corona».
  function descrizione(f) {
    const [viso, occhi, bocca, cima, mestiere] = TRATTI.map((t) => t.opzioni[f[t.id]].toLowerCase());
    return `Viso ${viso}, occhi ${occhi}, ${bocca}, ${cima}${f.mestiere ? `, ${mestiere}` : ""}`;
  }

  const nomeFile = (f) => `faccina-2-${TRATTI.map((t) => f[t.id].toString(36)).join("")}-${COLORI.map((c) => f.colori[c].slice(1)).join("-")}.png`;

  function daNome(file) {
    const m = /^faccina-(1-[0-9a-z]{4}|2-[0-9a-z]{5})-([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})\.png$/.exec(file);
    if (!m) return null;
    const vecchio = m[1][0] === "1";
    const indici = [...m[1].slice(2)].map((c) => parseInt(c, 36));
    if (indici.some((n, i) => n >= (vecchio ? PRIME[i] : TRATTI[i].opzioni.length))) return null;
    const [viso, occhi, bocca, cima, mestiere = 0] = indici;
    return faccia(viso, occhi, bocca, cima, mestiere, `#${m[2]}`, `#${m[3]}`, `#${m[4]}`);
  }

  // Colori per «A caso»: tonalità di pelle, fondi pieni e tinte per vestiti e accessori.
  const TAVOLOZZA = {
    viso: ["#ffdbc0", "#f6d3b3", "#e8b48a", "#d9a066", "#b57a50", "#96603f", "#6f4430"],
    sfondo: ["#3b5bdb", "#e8590c", "#6d4aa8", "#0b7285", "#2f9e44", "#c2255c", "#8f5a2e"],
    accessorio: ["#ff922b", "#7048e8", "#15c2a6", "#ffd23f", "#e03131", "#1c7ed6", "#495057"],
  };

  // Varia la persona con i soli tratti sobri; il mestiere lo decide chi chiama.
  function aCaso(mestiere = 0, caso = Math.random) {
    const uno = (n) => Math.floor(caso() * n);
    const [viso, occhi, bocca, cima] = PRIME.map((primo, i) => primo + uno(TRATTI[i].opzioni.length - primo));
    return faccia(viso, occhi, bocca, cima, mestiere, ...COLORI.map((c) => TAVOLOZZA[c][uno(TAVOLOZZA[c].length)]));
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

  // Il disegno delle faccine `faccina-1-`, a tutto campo.
  function partiPrime(f) {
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

  /* Il busto: testa e spalle, con vestito e segno del mestiere. Lo usano i volti umani
     e tutto ciò che ha un mestiere. Testa centrata in x = 128, mento verso y = 175. */
  const TESTE = [
    "M128 54C160 54 180 78 180 114C180 150 154 176 128 176C102 176 76 150 76 114C76 78 96 54 128 54Z",
    "M128 56C163 56 185 82 185 116C185 150 160 174 128 174C96 174 71 150 71 116C71 82 93 56 128 56Z",
    "M128 55C164 55 181 74 181 106L181 130C181 158 156 176 128 176C100 176 75 158 75 130L75 106C75 74 92 55 128 55Z",
  ];
  const CARTA = "#fff8e7";
  const ORO = "#ffc93c";
  const METALLO = "#d5d9e6";
  const OMBRA = "rgba(42,27,51,0.28)";

  // I tratti delle prime faccine, rimpiccioliti per stare su un busto.
  const SCALA = 0.62;
  const riduci = (p) => ({
    ...p,
    d: p.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) =>
      `${Math.round((128 + (x - 128) * SCALA) * 10) / 10} ${Math.round((116 + (y - 146) * SCALA) * 10) / 10}`),
    ...(p.spessore && { spessore: Math.max(4, p.spessore * 0.75) }),
  });

  const rettangolo = (x, y, l, a, r) =>
    `M${x + r} ${y}L${x + l - r} ${y}Q${x + l} ${y} ${x + l} ${y + r}L${x + l} ${y + a - r}Q${x + l} ${y + a} ${x + l - r} ${y + a}` +
    `L${x + r} ${y + a}Q${x} ${y + a} ${x} ${y + a - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  // Un nastro colorato con il bordo scuro.
  const nastro = (d, colore, spessore) => [linea(d, spessore + 10), linea(d, spessore, colore)];
  // Più cerchi che si fondono in un'unica sagoma con un solo bordo.
  const nuvola = (cerchi, colore) => [
    ...cerchi.map(([x, y, r]) => piena(ellisse(x, y, r), colore)),
    ...cerchi.map(([x, y, r]) => macchia(ellisse(x, y, r - 3), colore)),
  ];

  // Le spalle finiscono sul bordo del cerchio: il fondo è un arco di raggio 127,5, a passi di 15 gradi.
  function arcoFondo(da, a) {
    const passi = Math.ceil((a - da) / 15);
    const passo = (((a - da) / passi) * Math.PI) / 180;
    const k = (4 / 3) * Math.tan(passo / 4) * 127.5;
    const n = (v) => Math.round(v * 10) / 10;
    return Array.from({ length: passi }, (_, i) => {
      const t = (da * Math.PI) / 180 + i * passo;
      const u = t + passo;
      const [c, s, cu, su] = [Math.cos(t), Math.sin(t), Math.cos(u), Math.sin(u)];
      return `C${n(128 + 127.5 * c - k * s)} ${n(128 + 127.5 * s + k * c)} ${n(128 + 127.5 * cu + k * su)} ${n(128 + 127.5 * su - k * cu)} ${n(128 + 127.5 * cu)} ${n(128 + 127.5 * su)}`;
    }).join("");
  }
  const SPALLA = "M43.6 218.6C52 196 76 184 104 180Q128 196 152 180C180 184 204 196 212.4 218.6";
  const spalle = (colore) => [macchia(`${SPALLA}${arcoFondo(47, 133)}Z`, colore), linea(SPALLA, BORDO)];

  // Capelli: ciò che sta dietro la testa e ciò che le sta davanti.
  const chioma = (colore, davanti, dietro = []) => ({
    colore,
    davanti: davanti.map((d) => piena(d, colore, 6)),
    dietro: dietro.map((d) => piena(d, colore, 6)),
  });
  const CAPELLI = [
    chioma("#5a3620", ["M74 114C66 62 96 40 128 40C164 38 190 62 182 114L173 112C173 98 170 88 163 80C142 90 110 90 92 76C86 86 83 98 83 112Z"]),
    chioma("#241c22", ["M74 118C64 62 96 38 132 40C170 40 192 70 182 118L174 116C174 94 167 80 154 68C140 90 112 100 82 96L82 118Z"]),
    chioma("#a8481c",
      ["M76 122C68 66 92 42 128 42C164 42 188 66 180 122C172 104 170 88 160 74C142 94 108 100 85 94Q79 106 76 122Z"],
      ["M62 192C50 150 56 38 128 36C200 38 206 150 194 192Q160 204 128 192Q96 204 62 192Z"]),
    chioma("#241c22",
      ["M74 104C70 60 98 42 128 42C158 42 186 60 182 104C150 82 106 82 74 104Z"],
      ["M62 158C52 86 68 36 128 36C188 36 204 86 194 158Q178 170 162 158L94 158Q78 170 62 158Z"]),
    {
      colore: "#2e1f1b",
      dietro: nuvola([[76, 104, 22], [80, 74, 23], [102, 52, 24], [130, 44, 25], [158, 52, 24], [177, 74, 23], [180, 104, 22]], "#2e1f1b"),
      davanti: nuvola([[89, 78, 13], [107, 66, 14], [128, 62, 14], [149, 66, 14], [167, 78, 13]], "#2e1f1b"),
    },
    chioma("#4a2c1d",
      ["M75 116C68 68 96 48 128 48C160 48 188 68 181 116C174 88 160 76 134 72C118 86 92 88 82 94Q78 104 75 116Z"],
      [ellisse(128, 42, 27, 24)]),
    chioma("#b8b4c2", ["M76 108C72 66 98 46 128 46C158 46 184 66 180 108L173 106C172 90 166 80 156 74C138 80 118 80 100 74C90 80 84 90 83 106Z"]),
    chioma("#d99a32",
      ["M76 108C72 62 100 42 128 42C158 42 184 62 180 108C170 96 162 84 158 70C144 92 108 98 76 108Z"],
      ["M64 172Q48 150 64 132Q48 108 68 90C70 52 98 36 128 36C158 36 186 52 188 90Q208 108 192 132Q208 150 192 172Q176 182 164 166L92 166Q80 182 64 172Z"]),
  ];

  const sopracciglia = (y = 99) => [linea(`M96 ${y + 2}Q107 ${y - 5} 118 ${y}`, 6), linea(`M138 ${y}Q149 ${y - 5} 160 ${y + 2}`, 6)];
  const pupilla = (x, y = 116) => [macchia(ellisse(x, y, 7, 8.5), SCURO), macchia(ellisse(x + 2.5, y - 3, 2.6), BIANCO)];
  const OCCHI_UMANI = [
    () => [...sopracciglia(), ...pupilla(108), ...pupilla(148)],
    () => [...sopracciglia(), linea("M99 119Q108 108 117 119", 6), linea("M139 119Q148 108 157 119", 6)],
    () => [...sopracciglia(97), ...pupilla(108), ...pupilla(148),
      linea("M99 110Q107 104 116 108L97 105", 5), linea("M157 110Q149 104 140 108L159 105", 5)],
  ];
  const naso = linea("M129 122Q136 137 126 138", 5, OMBRA);
  const BOCCHE_UMANE = [
    () => [linea("M111 151Q128 163 145 151", 6)],
    () => [piena("M109 149Q128 153 147 149C144 164 137 169 128 169C119 169 112 164 109 149Z", BIANCO, 5)],
    (colore, pelle) => [
      piena("M77 122C78 164 104 182 128 182C152 182 178 164 179 122C170 144 158 142 146 141Q128 136 110 141C98 142 86 144 77 122Z", colore, 5),
      macchia(ellisse(128, 153, 21, 11), pelle),
      linea("M114 150Q128 162 142 150", 6),
    ],
  ];

  const matita = (su) => [
    piena(su("M-8 -40L8 -40L8 30L0 48L-8 30Z"), ORO, 5),
    piena(su("M-8 -40L-8 -48Q-8 -54 0 -54Q8 -54 8 -48L8 -40Z"), "#ff8fab", 5),
    macchia(su("M-4 39L4 39L0 48Z"), SCURO),
  ];
  // La mano che regge un oggetto.
  const mano = (x, y, pelle) => piena(ellisse(x, y, 13, 11), pelle, 5);

  /* Per ogni mestiere: `dietro` sta alle spalle della testa, `vestito` veste il busto,
     `davanti` va sopra il volto. `c` è il colore libero, `pelle` quello del viso. */
  const MESTIERI = [
    { vestito: (c) => [...spalle(c), linea("M104 181Q128 204 152 181", 6)] },
    { // Supervisore: giacca e cuffie con microfono da regia.
      vestito: () => [
        ...spalle("#2f3b5c"),
        piena("M104 180Q128 190 152 180L128 232Z", BIANCO, 5),
        piena("M128 190L137 199L132 228L128 236L124 228L119 199Z", "#e03131", 4),
        linea("M103 181L111 214L128 238L145 214L153 181", 6),
      ],
      davanti: (c) => [
        ...nastro("M70 112C62 56 92 27 128 27C164 27 194 56 186 112", c, 11),
        piena(rettangolo(57, 96, 27, 52, 12), c), piena(rettangolo(172, 96, 27, 52, 12), c),
        ...nastro("M68 140C68 164 82 171 106 164", c, 5),
        piena(ellisse(112, 162, 14, 11), SCURO, 5), macchia(ellisse(108, 158, 4, 3), METALLO),
      ],
    },
    { // Product manager: matita sull'orecchio e cartellina con le spunte.
      vestito: (c) => spalle(c),
      davanti: (c, pelle) => [
        ...matita((d) => sposta(d, 184, 106, 32)),
        piena(rettangolo(82, 181, 92, 60, 9), "#a9713f"),
        macchia(rettangolo(90, 189, 76, 45, 3), CARTA),
        ...[201, 214, 226].flatMap((y) => [
          linea(`M98 ${y}L103 ${y + 4}L113 ${y - 6}`, 6, "#2b8a3e"),
          linea(`M123 ${y}L156 ${y}`, 6),
        ]),
        piena(rettangolo(109, 173, 38, 16, 6), METALLO, 5),
        mano(80, 217, pelle), mano(176, 217, pelle),
      ],
    },
    { // Architetto: casco da cantiere, gilet e squadra da disegno.
      vestito: () => [
        ...spalle("#ff7a1a"),
        piena("M104 180Q128 194 152 180L128 220Z", "#e7f0ff", 5),
        linea("M67 208L76 237", 10, "#fff3bf"), linea("M189 208L180 237", 10, "#fff3bf"),
      ],
      davanti: (c, pelle) => [
        piena("M70 78C70 37 96 17 128 17C160 17 186 37 186 78Z", c),
        piena(rettangolo(115, 15, 26, 50, 10), c, 6),
        piena(rettangolo(52, 72, 152, 19, 9), c),
        macchia("M83 62C85 46 93 36 103 30L107 36C98 43 92 52 90 63Z", LUCE),
        piena("M139 174L139 240L211 219Z", "#99e9f2", 6),
        piena("M152 196L152 223L181 214Z", "#ff7a1a", 4),
        mano(145, 231, pelle),
      ],
    },
    { // Sviluppatore: felpa col cappuccio, occhiali e </> sul petto.
      dietro: (c) => [
        piena("M58 208C36 170 38 98 58 62C74 32 100 22 128 22C156 22 182 32 198 62C218 98 220 170 198 208Z", c),
        macchia(ellisse(128, 112, 70, 78), OMBRA),
        linea(ellisse(128, 112, 70, 78), 5),
      ],
      vestito: (c) => spalle(c),
      davanti: () => [
        ...[88, 135].map((x) => linea(rettangolo(x, 103, 33, 27, 9), 7)),
        linea("M121 112Q128 107 135 112", 7), linea("M88 111L76 108", 6), linea("M168 111L180 108", 6),
        ...["M101 200L82 217L101 234", "M139 196L117 240", "M155 200L174 217L155 234"].flatMap((d) => [linea(d, 17), linea(d, 8, BIANCO)]),
      ],
    },
    { // Collaudatore: camice e lente d'ingrandimento davanti a un occhio.
      vestito: () => [
        ...spalle("#f1f3f8"),
        piena("M104 180Q128 194 152 180L128 226Z", "#4a5578", 5),
        linea("M103 181L104 210L128 228L152 210L153 181", 6),
      ],
      davanti: (c, pelle) => [
        ...nastro("M174 148L200 192", c, 14),
        piena(ellisse(152, 116, 38), pelle, 1),
        macchia(ellisse(152, 116, 37), "rgba(190,235,255,0.35)"),
        linea("M134 96Q152 84 172 95", 8),
        piena(ellisse(152, 119, 17, 20), BIANCO, 4),
        macchia(ellisse(152, 121, 11, 13), SCURO), macchia(ellisse(156, 115, 4.5), BIANCO),
        linea(ellisse(152, 116, 39), 19), linea(ellisse(152, 116, 39), 10, c),
        mano(199, 193, pelle),
      ],
    },
    { // Revisore: toga con il colletto bianco, occhiali da lettura e bilancia.
      vestito: (c) => [
        ...spalle(c),
        piena("M106 177L126 184L118 232L94 226Z", BIANCO, 5),
        piena("M150 177L130 184L138 232L162 226Z", BIANCO, 5),
      ],
      davanti: (c, pelle) => [
        ...[89, 137].map((x) => piena(`M${x} 126L${x + 30} 126C${x + 30} 147 ${x} 147 ${x} 126Z`, "rgba(210,240,255,0.55)", 6)),
        linea("M119 128Q128 122 137 128", 6), linea("M89 127L77 116", 5), linea("M167 127L179 116", 5),
        ...nastro("M189 150L189 218", ORO, 7),
        ...nastro("M165 157L213 157", ORO, 7),
        ...[165, 213].flatMap((x) => [
          linea(`M${x} 158L${x - 13} 186L${x + 13} 186Z`, 4),
          piena(`M${x - 16} 186L${x + 16} 186C${x + 14} 204 ${x - 14} 204 ${x - 16} 186Z`, ORO, 5),
        ]),
        piena(ellisse(189, 150, 8), ORO, 5),
        mano(189, 219, pelle),
      ],
    },
    { // DevOps: casco da astronauta con la visiera alzata e tuta con l'ingranaggio.
      dietro: (c) => [
        piena(ellisse(128, 108, 92, 90), "#eef0f7"),
        piena(ellisse(128, 116, 73, 75), "#39406b", 6),
        piena("M50 82C54 40 88 20 128 20C168 20 202 40 206 82C176 50 80 50 50 82Z", c),
        linea("M82 42Q100 31 122 30", 7, LUCE),
      ],
      vestito: (c) => [
        ...spalle("#eef0f7"),
        piena("M78 174Q128 204 178 174L184 188Q128 224 72 188Z", METALLO, 6),
        piena(stellata(128, 228, 23, 17, 8), c, 5),
        piena(ellisse(128, 228, 7), "#eef0f7", 5),
      ],
      davanti: () => [46, 210].map((x) => piena(ellisse(x, 84, 11, 14), METALLO, 6)),
    },
  ];

  // Ruota dentata con `n` denti, fra il raggio interno e quello esterno.
  function stellata(x, y, fuori, dentro, n) {
    return `M${Array.from({ length: n * 4 }, (_, i) => {
      const a = ((i - 0.5) * Math.PI) / (n * 2);
      const r = i % 4 < 2 ? fuori : dentro;
      return `${Math.round((x + r * Math.sin(a)) * 10) / 10} ${Math.round((y - r * Math.cos(a)) * 10) / 10}`;
    }).join("L")}Z`;
  }

  function partiBusto(f) {
    const { viso: pelle, sfondo, accessorio } = f.colori;
    const mestiere = MESTIERI[f.mestiere];
    const capelli = CAPELLI[f.cima - PRIME[3]];
    const umano = f.viso >= PRIME[0];
    const prima = VISI[f.viso];
    const testa = umano
      ? [
        piena(ellisse(76, 122, 11, 15), pelle, 6), piena(ellisse(180, 122, 11, 15), pelle, 6),
        piena(TESTE[f.viso - PRIME[0]], pelle),
        macchia(ellisse(94, 140, 11, 7), "rgba(255,85,120,0.28)"), macchia(ellisse(162, 140, 11, 7), "rgba(255,85,120,0.28)"),
      ]
      : [piena(prima.d, pelle), ...(prima.extra || [])].map(riduci);
    // Per gli accessori delle prime faccine la testa umana ha le misure equivalenti.
    const forma = umano ? { cima: 46, lati: [44, 212] } : prima;
    // Cappuccio e casco da astronauta coprono i capelli che stanno dietro.
    const coperti = f.mestiere === 4 || f.mestiere === 7;
    return [
      macchia("M0 0L256 0L256 256L0 256Z", sfondo),
      ...(capelli && !coperti ? capelli.dietro : []),
      ...(mestiere.dietro?.(accessorio) || []),
      piena(rettangolo(110, 150, 36, 46, 10), pelle, 6),
      macchia(ellisse(128, 176, 16, 9), OMBRA),
      ...mestiere.vestito(accessorio),
      ...testa,
      ...(f.occhi >= PRIME[1] ? OCCHI_UMANI[f.occhi - PRIME[1]]() : OCCHI[f.occhi]().map(riduci)),
      ...(umano ? [naso] : []),
      ...(f.bocca >= PRIME[2] ? BOCCHE_UMANE[f.bocca - PRIME[2]](capelli?.colore || "#5a3620", pelle) : BOCCHE[f.bocca](BOCCA_Y).map(riduci)),
      ...(capelli ? capelli.davanti : CIME[f.cima](forma, accessorio).map(riduci)),
      ...(mestiere.davanti?.(accessorio, pelle) || []),
    ];
  }

  function parti(f) {
    const prima = !f.mestiere && [f.viso, f.occhi, f.bocca, f.cima].every((n, i) => n < PRIME[i]);
    return prima ? partiPrime(f) : partiBusto(f);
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
