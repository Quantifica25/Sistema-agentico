/* Dal Markdown di issue e consegne a dati da impaginare: nessun HTML, nessun accesso alla pagina.
   Si carica nel browser come `Testo` e nei test con require(). */
(function (radice, crea) {
  if (typeof module === "object" && module.exports) module.exports = crea();
  else radice.Testo = crea();
})(this, function () {
  "use strict";

  /* Oltre questi limiti il resto si mostra com'è scritto: così la pagina non si blocca. */
  const NODI = 5000;
  const LIVELLI = 6;
  const COLONNE = 20;

  const RECINTO = /^([ \t]*)(`{3,}|~{3,})([\s\S]*)$/;
  const TITOLO = /^ {0,3}(#{1,6})[ \t]+([\s\S]*)$/;
  const VOCE = /^([ \t]*)(?:[-*+]|(\d{1,9})[.)])(?:[ \t]+|$)([\s\S]*)$/;

  const vuota = (r) => !r.trim();
  const rientro = (r) => /^[ \t]*/.exec(r)[0].length;
  const linea = (r) => /^([-*_])\1{2,}$/.test(r.replace(/[ \t]/g, ""));

  function recinto(r) {
    const m = RECINTO.exec(r);
    // Con i backtick, un altro backtick sulla riga è codice in riga, non un recinto.
    return m && !(m[2][0] === "`" && m[3].includes("`")) ? m : null;
  }

  function voce(r) {
    const m = !linea(r) && VOCE.exec(r);
    // Un numero come "007." non si potrebbe mostrare com'è scritto.
    return m && (m[2] === undefined || String(Number(m[2])) === m[2]) ? m : null;
  }

  /* Le sequenze di backtick si cercano una volta sola: il tempo resta lineare.
     Le richieste vanno fatte in ordine di posizione. */
  function chiusure(s) {
    const sequenze = new Map();
    for (const m of s.matchAll(/`+/g)) {
      if (!sequenze.has(m[0].length)) sequenze.set(m[0].length, { posti: [], i: 0 });
      sequenze.get(m[0].length).posti.push(m.index);
    }
    return (lunghezza, da) => {
      const gruppo = sequenze.get(lunghezza);
      while (gruppo?.posti[gruppo.i] <= da) gruppo.i++;
      return gruppo?.posti[gruppo.i];
    };
  }

  function celle(riga, attese) {
    let t = riga.trim();
    if (t.startsWith("|")) t = t.slice(1);
    if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
    // Divide sui "|" senza "\" davanti, ma non su quelli dentro il codice in riga.
    const chiusura = chiusure(t);
    const speciale = /`+|(?<!\\)\|/g;
    const tagli = [-1];
    for (let m; (m = speciale.exec(t));) {
      if (m[0] === "|") tagli.push(m.index);
      else speciale.lastIndex = (chiusura(m[0].length, m.index) ?? m.index) + m[0].length;
    }
    tagli.push(t.length);
    const pulite = (parti) => parti.map((c) => c.trim().replaceAll("\\|", "|"));
    const conCodice = pulite(tagli.slice(1).map((a, i) => t.slice(tagli[i] + 1, a)));
    if (attese === undefined || conCodice.length === attese) return conCodice;
    // Backtick spaiati in celle diverse sembrano codice: se i conti tornano solo dividendo a ogni "|", si divide così.
    const semplici = pulite(t.split(/(?<!\\)\|/));
    return semplici.length === attese ? semplici : conCodice;
  }

  function inizioTabella(righe, i) {
    const sotto = righe[i + 1];
    if (!righe[i].includes("|") || !sotto?.includes("|")) return false;
    const separatore = celle(sotto);
    return separatore.every((c) => /^:?-+:?$/.test(c)) && separatore.length === celle(righe[i], separatore.length).length;
  }

  /* In riga. Solo gli indirizzi https senza utente né password diventano collegamenti. */
  function indirizzo(testo) {
    if (!/^https:\/\//i.test(testo)) return null;
    try {
      const u = new URL(testo);
      if (u.username || u.password) return null;
      return { url: u.href, ...(u.hostname !== "github.com" && { dominio: u.hostname }) };
    } catch {
      return null;
    }
  }

  // Lettere, numeri, segni e simboli, tranne i riempitivi che si vedono come spazi.
  const VISIBILE = /(?![\u3164\u115f\u1160\uffa0\u2800])[\p{L}\p{N}\p{P}\p{S}]/u;
  const FINE_URL = /[\s<>"`[\]]/g;
  const PUNTEGGIATURA = /[.,;:!?'*|»”’…]/;

  function collegamento(s, inizio, aperta) {
    const fine = /[[\]]/g;
    fine.lastIndex = aperta;
    const chiusa = fine.exec(s);
    if (chiusa?.[0] !== "]" || s[chiusa.index + 1] !== "(") return null;
    const da = chiusa.index + 2;
    let a = da;
    for (let tonde = 0; a < s.length && !/[\s<>"`[\]]/.test(s[a]); a++) {
      if (s[a] === "(") tonde++;
      else if (s[a] === ")" && !tonde--) break;
    }
    const url = s.slice(da, a);
    const meta = s[a] === ")" && indirizzo(url);
    if (!meta) return null;
    const etichetta = s.slice(aperta, chiusa.index);
    // Un'etichetta di soli spazi o caratteri invisibili darebbe un collegamento che non si vede.
    const figli = VISIBILE.test(etichetta) ? inRiga(etichetta, false) : [url];
    return { nodo: { t: "a", ...meta, figli: s[inizio] === "!" ? uniti(["Immagine: ", ...figli]) : figli }, fine: a + 1 };
  }

  function indirizzoNudo(s, da) {
    FINE_URL.lastIndex = da;
    let a = FINE_URL.exec(s)?.index ?? s.length;
    const tutto = s.slice(da, a);
    const aperte = tutto.split("(").length;
    let chiuse = tutto.split(")").length;
    // La punteggiatura in coda è della frase, non dell'indirizzo; una tonda solo se è di troppo.
    while (a > da && (PUNTEGGIATURA.test(s[a - 1]) || (s[a - 1] === ")" && chiuse > aperte))) {
      if (s[--a] === ")") chiuse--;
    }
    const testo = s.slice(da, a);
    const meta = indirizzo(testo);
    return { nodo: meta && { t: "a", ...meta, figli: [testo] }, fine: Math.max(a, da + 8) };
  }

  const uniti = (pezzi) => {
    const esito = [];
    let testo = "";
    for (const p of pezzi) {
      if (typeof p === "string") testo += p;
      else {
        if (testo) esito.push(testo);
        testo = "";
        esito.push(p.t === "b" ? { t: "b", figli: uniti(p.figli) } : p);
      }
    }
    if (testo) esito.push(testo);
    return esito;
  };

  function inRiga(s, conCollegamenti = true) {
    const chiusuraDi = chiusure(s);
    const speciale = conCollegamenti ? /`+|!?\[|https:\/\/|\*+/gi : /`+|\*+/g;
    const pezzi = [];
    let letto = 0;
    const metti = (da, nodo, a) => {
      pezzi.push(s.slice(letto, da), nodo);
      letto = speciale.lastIndex = a;
    };
    for (let m; (m = speciale.exec(s));) {
      const i = m.index;
      const n = m[0].length;
      if (m[0][0] === "`") {
        const chiusura = chiusuraDi(n, i);
        if (chiusura === undefined) continue;
        let testo = s.slice(i + n, chiusura);
        if (testo.startsWith(" ") && testo.endsWith(" ") && testo.trim()) testo = testo.slice(1, -1);
        metti(i, { t: "code", testo }, chiusura + n);
      } else if (m[0][0] === "*") {
        // Accanto a "/" è un percorso come "src/**", non un grassetto.
        if (n !== 2 || s[i - 1] === "/" || s[i + 2] === "/") continue;
        metti(i, { delimitatore: true, apre: /\S/.test(s[i + 2] || ""), chiude: /\S/.test(s[i - 1] || "") }, i + 2);
      } else if (m[0].endsWith("[")) {
        const link = collegamento(s, i, i + n);
        if (link) metti(i, link.nodo, link.fine);
      } else {
        const { nodo, fine } = indirizzoNudo(s, i);
        if (nodo) metti(i, nodo, fine);
        else speciale.lastIndex = fine;
      }
    }
    pezzi.push(s.slice(letto));
    // I "**" si accoppiano alla fine: quelli spaiati restano testo.
    const esito = [];
    let aperto = -1;
    for (const p of pezzi) {
      if (!p.delimitatore) {
        if (p !== "") esito.push(p);
      } else if (aperto >= 0 && p.chiude && esito.length > aperto + 1) {
        const figli = esito.splice(aperto + 1);
        esito[aperto] = { t: "b", figli };
        aperto = -1;
      } else {
        if (p.apre) aperto = esito.length;
        esito.push("**");
      }
    }
    return uniti(esito);
  }

  /* Blocchi. Ogni lettore restituisce il blocco (null se supera i limiti) e la riga successiva. */
  function leggiRecinto(righe, i) {
    const [, spazi, segno, info] = recinto(righe[i]);
    const chiusura = new RegExp(`^[ \\t]*${segno[0]}{${segno.length},}[ \\t]*$`);
    let fine = i + 1;
    while (fine < righe.length && !chiusura.test(righe[fine])) fine++;
    // Senza chiusura resta tutto letterale, apertura compresa.
    if (fine === righe.length) return [{ t: "pre", testo: righe.slice(i).join("\n") }, fine];
    const testo = righe.slice(i + 1, fine).map((r) => r.slice(Math.min(rientro(r), spazi.length))).join("\n");
    return [{ t: "pre", testo, ...(info.trim() && { info: info.trim() }) }, fine + 1];
  }

  function leggiTabella(righe, i) {
    const testa = celle(righe[i], celle(righe[i + 1]).length);
    const n = testa.length;
    let fine = i + 2;
    const corpo = [];
    for (; fine < righe.length && righe[fine].includes("|") && !recinto(righe[fine]) && !TITOLO.test(righe[fine]) && !voce(righe[fine]); fine++) {
      const c = celle(righe[fine], n);
      // Le celle in più si uniscono all'ultima, per non perdere testo.
      if (c.length > n) c.push(c.splice(n - 1).join(" | "));
      while (c.length < n) c.push("");
      corpo.push(c);
      if (corpo.length * n > NODI) return [null, fine];
    }
    if (n > COLONNE) return [null, fine];
    return [{ t: "tabella", testa: testa.map((c) => inRiga(c)), righe: corpo.map((r) => r.map((c) => inRiga(c))) }, fine];
  }

  /* Elenchi annidati per rientro. Finché si legge, il testo di una voce è una lista di righe. */
  function leggiElenco(righe, i) {
    const primo = voce(righe[i]);
    const tipo = (m) => (m[2] === undefined ? "ul" : "ol");
    const radice = { t: tipo(primo), voci: [] };
    const pila = [{ rientro: primo[1].length, elenco: radice }];
    const ultima = () => pila.at(-1).elenco.voci.at(-1);
    const aggiungi = (riga) => {
      const parti = ultima().figli;
      if (!parti.at(-1)?.righe) parti.push({ righe: [] });
      parti.at(-1).righe.push(riga);
    };
    let dopoVuota = false;
    let troppo = false;
    for (; i < righe.length; i++) {
      const riga = righe[i];
      if (vuota(riga)) { dopoVuota = true; continue; }
      const spazi = rientro(riga);
      const m = voce(riga);
      if (recinto(riga)) {
        if (spazi <= pila[0].rientro) break;
        const [blocco, fine] = leggiRecinto(righe, i);
        ultima().figli.push(blocco);
        i = fine - 1;
      } else if (m) {
        while (pila.length > 1 && spazi < pila.at(-1).rientro) pila.pop();
        const cima = pila.at(-1);
        if (cima.elenco.voci.length && spazi >= cima.rientro + 2) {
          const figlio = { t: tipo(m), voci: [] };
          ultima().figli.push(figlio);
          pila.push({ rientro: spazi, elenco: figlio });
          if (pila.length > LIVELLI) troppo = true;
        } else if (cima.elenco.t !== tipo(m)) {
          if (pila.length === 1) break;
          const fratello = { t: tipo(m), voci: [] };
          pila.pop();
          ultima().figli.push(fratello);
          pila.push({ rientro: cima.rientro, elenco: fratello });
        }
        pila.at(-1).elenco.voci.push({ ...(m[2] !== undefined && { n: Number(m[2]) }), figli: m[3] ? [{ righe: [m[3]] }] : [] });
      } else if (spazi > pila[0].rientro && !TITOLO.test(riga) && !inizioTabella(righe, i)) {
        while (pila.length > 1 && spazi <= pila.at(-1).rientro) pila.pop();
        if (dopoVuota) aggiungi("");
        aggiungi(riga.trimStart());
      } else break;
      dopoVuota = false;
    }
    const chiudi = (elenco) => {
      for (const v of elenco.voci) {
        v.figli = v.figli.flatMap((p) => (p.righe ? inRiga(p.righe.join("\n")) : p.t === "pre" ? [p] : [chiudi(p)]));
      }
      return elenco;
    };
    return [troppo ? null : chiudi(radice), i];
  }

  function leggiBlocco(righe, i, livelli) {
    const riga = righe[i];
    if (recinto(riga)) return leggiRecinto(righe, i);
    const titolo = TITOLO.exec(riga);
    if (titolo?.[2].trim()) {
      // I livelli partono da h4 e non saltano: h2 e h3 sono della pagina.
      const livello = titolo[1].length;
      while (livelli.at(-1) >= livello) livelli.pop();
      livelli.push(livello);
      return [{ t: "h", livello: Math.min(3 + livelli.length, 6), figli: inRiga(titolo[2].trim()) }, i + 1];
    }
    if (voce(riga)) return leggiElenco(righe, i);
    if (inizioTabella(righe, i)) return leggiTabella(righe, i);
    let fine = i + 1;
    while (fine < righe.length && !vuota(righe[fine]) && !recinto(righe[fine]) && !TITOLO.test(righe[fine])
      && !voce(righe[fine]) && !inizioTabella(righe, fine)) fine++;
    return [{ t: "p", figli: inRiga(righe.slice(i, fine).join("\n")) }, fine];
  }

  // Quanti elementi costerebbe alla pagina.
  const conta = (x) => {
    if (typeof x === "string") return 1;
    if (Array.isArray(x)) return x.reduce((n, y) => n + conta(y), 0);
    const celleDi = x.t === "tabella" ? x.testa.length * (x.righe.length + 1) : 0;
    return 1 + celleDi + conta(x.figli || []) + conta(x.voci || []) + conta(x.testa || []) + conta(x.righe || []);
  };

  function analizza(testo) {
    const righe = String(testo).split(/\r\n?|\n/);
    const blocchi = [];
    const livelli = [];
    let nodi = 0;
    for (let i = 0; i < righe.length;) {
      if (vuota(righe[i])) { i++; continue; }
      const [blocco, fine] = leggiBlocco(righe, i, livelli);
      nodi += blocco ? conta(blocco) : Infinity;
      if (nodi > NODI) {
        blocchi.push({ t: "grezzo", testo: righe.slice(i).join("\n") });
        break;
      }
      blocchi.push(blocco);
      i = fine;
    }
    return blocchi;
  }

  return { analizza };
});
