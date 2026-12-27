"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./faccina.js");
const L = require("./logica.js");

const base = F.PARTENZA["project-manager"];
// Le prime faccine non hanno il mestiere e usano solo le opzioni di allora.
const PRIME = [6, 6, 6, 8];
// Tutti gli incroci dei tratti indicati, gli altri fermi a `base`; l'ultimo tratto gira per primo.
const incroci = (ids, quante = F.TRATTI.map((t) => t.opzioni.length)) =>
  ids.reduce(
    (elenco, id) => elenco.flatMap((f) =>
      Array.from({ length: quante[F.TRATTI.findIndex((t) => t.id === id)] }, (_, i) => ({ ...f, [id]: i }))),
    [base],
  );
// Il disegno è fatto di pezzi indipendenti: solo viso, accessorio o capelli e mestiere si influenzano
// (misure della testa, capelli coperti). Occhi e bocca non dipendono dalla testa: bastano le loro coppie
// con ogni mestiere. Così si vede ogni pezzo senza generare le oltre 90.000 combinazioni.
const combinazioni = [...incroci(["viso", "cima", "mestiere"]), ...incroci(["occhi", "bocca", "mestiere"])];
// Le stesse, con occhi e bocca che cambiano anche sulle teste, e un caso per ogni estremo.
const miste = combinazioni.map((f, i) => (i < 1152 ? { ...f, occhi: i % 9, bocca: Math.floor(i / 9) % 9 } : f));

test("CA3/CA4 il nome del file si rilegge uguale per ogni opzione di ogni tratto ed è un avatar valido", () => {
  const ultime = Object.fromEntries(F.TRATTI.map((t) => [t.id, t.opzioni.length - 1]));
  for (const f of [...miste, { ...base, ...ultime }]) {
    const nome = F.nomeFile(f);
    assert.ok(L.avatarValido(nome), nome);
    assert.deepEqual(F.daNome(nome), f);
  }
});

test("CA4 un nome che non descrive una faccina dà null", () => {
  const validi = "faccina-2-00000-ffd23f-6d4aa8-111111.png";
  assert.ok(F.daNome(validi));
  for (const n of [
    "", "developer.png", "qa-1798319725.png",
    validi.replace("-2-", "-3-"), validi.replace("-2-", "-1-"), validi.replace("00000", "0000"), validi.replace("00000", "90000"), validi.replace("00000", "00008"),
    validi.replace("00000", "000g0"), "faccina-1-6000-ffd23f-6d4aa8-111111.png", "faccina-1-0008-ffd23f-6d4aa8-111111.png",
    validi.replace("ffd23f", "FFD23F"), validi.replace("ffd23f", "ffd"), validi.replace(".png", ".jpg"), `x${validi}`, `${validi}x`,
  ]) assert.equal(F.daNome(n), null, n);
});

test("CA4 le faccine `faccina-1-` si rileggono senza mestiere e si disegnano come prima", () => {
  const f = F.daNome("faccina-1-2231-99e9f2-8f5a2e-ffe600.png");
  assert.deepEqual(f, { viso: 2, occhi: 2, bocca: 3, cima: 1, mestiere: 0, colori: { viso: "#99e9f2", sfondo: "#8f5a2e", accessorio: "#ffe600" } });
  // Impronta di tutti i disegni possibili con le opzioni di allora, presa prima di aggiungere i volti umani.
  const impronta = require("node:crypto").createHash("sha256");
  for (const c of incroci(["viso", "occhi", "bocca", "cima"], PRIME)) {
    impronta.update(JSON.stringify(F.parti({ ...c, mestiere: 0 })));
  }
  assert.equal(impronta.digest("hex"), "270a74aa609eb33224e363c4eef550512342914ad885a4b5a5875ec7756cda8a");
});

test("CA3 ogni opzione di un tratto disegna qualcosa di diverso", () => {
  for (const t of F.TRATTI) {
    assert.ok(t.opzioni.length >= 4, t.id);
    const disegni = t.opzioni.map((_, i) => JSON.stringify(F.parti({ ...base, [t.id]: i })));
    assert.equal(new Set(disegni).size, t.opzioni.length, t.id);
  }
});

// I tracciati hanno solo punti assoluti: se stanno nel cerchio i punti di controllo, ci stanno anche le curve.
test("CA1 tutto, tranne lo sfondo, sta nel cerchio", () => {
  // In più le prime faccine, con ogni coppia di occhi e bocca di allora.
  const antiche = incroci(["occhi", "bocca"], PRIME).map((f) => ({ ...f, viso: 0, cima: 0, mestiere: 0 }));
  for (const f of [...miste, ...antiche]) {
    for (const p of F.parti(f).slice(1)) {
      assert.match(p.d, /^[MLCQZ\d\s.-]+$/);
      const n = p.d.match(/-?[\d.]+/g).map(Number);
      for (let i = 0; i < n.length; i += 2) {
        const distanza = Math.hypot(n[i] - 128, n[i + 1] - 128) + (p.spessore || 0) / 2;
        assert.ok(distanza <= 128, `${F.nomeFile(f)}: punto ${n[i]},${n[i + 1]}`);
      }
    }
  }
});

test("CA1 si parte con 7 faccine diverse, con sfondi diversi, una per ruolo", () => {
  const faccine = Object.values(F.PARTENZA);
  assert.deepEqual(Object.keys(F.PARTENZA).sort(), L.RUOLI.map((r) => r.id).sort());
  assert.equal(new Set(faccine.map(F.nomeFile)).size, 7);
  assert.equal(new Set(faccine.map((f) => f.colori.sfondo)).size, 7);
  for (const f of faccine) assert.deepEqual(F.daNome(F.nomeFile(f)), f);
});

test("CA1/CA3 «A caso» tiene il mestiere e dà sempre una persona sobria e salvabile, anche agli estremi", () => {
  for (const caso of [() => 0, () => 0.999999, Math.random]) {
    const f = F.aCaso(4, caso);
    assert.equal(f.mestiere, 4);
    PRIME.forEach((n, i) => assert.ok(f[F.TRATTI[i].id] >= n, F.TRATTI[i].id));
    assert.deepEqual(F.daNome(F.nomeFile(f)), f);
  }
});

test("CA1/CA2 la galleria ha 18 faccine sobrie, diverse e salvabili: prima i 7 mestieri", () => {
  assert.equal(F.GALLERIA.length, 18);
  assert.equal(new Set(F.GALLERIA.map(F.nomeFile)).size, 18);
  assert.equal(new Set(F.GALLERIA.map(F.descrizione)).size, 18);
  for (const f of F.GALLERIA) {
    assert.ok(L.avatarValido(F.nomeFile(f)));
    assert.deepEqual(F.daNome(F.nomeFile(f)), f);
    PRIME.forEach((n, i) => assert.ok(f[F.TRATTI[i].id] >= n, F.nomeFile(f)));
  }
  assert.deepEqual(F.GALLERIA.slice(0, 7), Object.values(F.PARTENZA));
  assert.deepEqual(F.GALLERIA.slice(0, 7).map((f) => f.mestiere).sort(), [1, 2, 3, 4, 5, 6, 7]);
});
