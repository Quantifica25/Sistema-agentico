"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("./faccina.js");
const L = require("./logica.js");

const base = F.PARTENZA["project-manager"];
const combinazioni = F.TRATTI.reduce(
  (elenco, t) => elenco.flatMap((f) => t.opzioni.map((_, i) => ({ ...f, [t.id]: i }))),
  [{ colori: base.colori }],
);

test("il nome del file si rilegge uguale per tutte le combinazioni ed è un avatar valido", () => {
  assert.equal(combinazioni.length, F.TRATTI.reduce((n, t) => n * t.opzioni.length, 1));
  for (const f of combinazioni) {
    const nome = F.nomeFile(f);
    assert.ok(L.avatarValido(nome), nome);
    assert.deepEqual(F.daNome(nome), f);
  }
});

test("un nome che non descrive una faccina dà null", () => {
  const validi = "faccina-1-0000-ffd23f-6d4aa8-111111.png";
  assert.ok(F.daNome(validi));
  for (const n of [
    "", "developer.png", "qa-1798319725.png",
    validi.replace("-1-", "-2-"), validi.replace("0000", "6000"), validi.replace("0000", "0008"), validi.replace("0000", "000z"),
    validi.replace("ffd23f", "FFD23F"), validi.replace("ffd23f", "ffd"), validi.replace(".png", ".jpg"), `x${validi}`, `${validi}x`,
  ]) assert.equal(F.daNome(n), null, n);
});

test("ogni opzione di un tratto disegna qualcosa di diverso", () => {
  for (const t of F.TRATTI) {
    assert.ok(t.opzioni.length >= 4, t.id);
    const disegni = t.opzioni.map((_, i) => JSON.stringify(F.parti({ ...base, [t.id]: i })));
    assert.equal(new Set(disegni).size, t.opzioni.length, t.id);
  }
});

// I tracciati hanno solo punti assoluti: se stanno nel cerchio i punti di controllo, ci stanno anche le curve.
test("tutto, tranne lo sfondo, sta nel cerchio", () => {
  for (const f of combinazioni) {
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

test("si parte con 7 faccine diverse, con sfondi diversi, una per ruolo", () => {
  const faccine = Object.values(F.PARTENZA);
  assert.deepEqual(Object.keys(F.PARTENZA).sort(), L.RUOLI.map((r) => r.id).sort());
  assert.equal(new Set(faccine.map(F.nomeFile)).size, 7);
  assert.equal(new Set(faccine.map((f) => f.colori.sfondo)).size, 7);
  for (const f of faccine) assert.deepEqual(F.daNome(F.nomeFile(f)), f);
});

test("«A caso» dà sempre una faccina salvabile, anche agli estremi", () => {
  for (const caso of [() => 0, () => 0.999999, Math.random]) {
    const f = F.aCaso(caso);
    assert.deepEqual(F.daNome(F.nomeFile(f)), f);
  }
});

test("la galleria ha 18 faccine diverse e salvabili, che comprendono quelle di partenza e usano ogni opzione", () => {
  assert.equal(F.GALLERIA.length, 18);
  assert.equal(new Set(F.GALLERIA.map(F.nomeFile)).size, 18);
  assert.equal(new Set(F.GALLERIA.map(F.descrizione)).size, 18);
  for (const f of F.GALLERIA) {
    assert.ok(L.avatarValido(F.nomeFile(f)));
    assert.deepEqual(F.daNome(F.nomeFile(f)), f);
  }
  for (const f of Object.values(F.PARTENZA)) assert.ok(F.GALLERIA.includes(f));
  for (const t of F.TRATTI) assert.equal(new Set(F.GALLERIA.map((f) => f[t.id])).size, t.opzioni.length, t.id);
});
