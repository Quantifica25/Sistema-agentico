"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("./logica.js");

const voce = (etichette, altro = {}) => ({ pr: false, bozza: false, etichette, ...altro });

test("il profilo scritto si rilegge uguale", () => {
  const p = { nome: "Perché no? D'Àgata", avatar: "qa-1798319725.png", modello: "opus" };
  assert.equal(L.scriviProfilo(p), "Nome: Perché no? D'Àgata\nAvatar: qa-1798319725.png\nModello: opus\n");
  assert.deepEqual(L.leggiProfilo(L.scriviProfilo(p)), p);
  assert.deepEqual(L.leggiProfilo("Nome: Bussola\r\nAvatar: a.png\r\n"), { nome: "Bussola", avatar: "a.png", modello: "sonnet" });
});

test("i nomi che potrebbero alterare le istruzioni sono rifiutati", () => {
  for (const n of ["", "   ", "a\nb", "a\u2028b", "a\u202eb", "<b>", "${{ x }}", "`x`", "*x*", "[x]", "x".repeat(41)]) assert.notEqual(L.controllaNome(n), "", JSON.stringify(n));
  assert.equal(L.controllaNome("x".repeat(40)), "");
  assert.throws(() => L.scriviProfilo({ nome: "a\nAvatar: b.png", avatar: "a.png", modello: "sonnet" }));
});

test("il modello è uno di quelli ammessi", () => {
  assert.equal(L.leggiProfilo("Nome: A\nModello: Opus \n").modello, "opus");
  assert.equal(L.leggiProfilo("Nome: A\nModello:\n").modello, "sonnet");
  assert.equal(L.leggiProfilo("Nome: A\nModello: gpt\n").modello, "");
  assert.throws(() => L.scriviProfilo({ nome: "A", avatar: "a.png", modello: "gpt" }));
});

test("l'avatar è solo un nome di file PNG", () => {
  for (const f of ["../x.png", "a/b.png", "A.png", "a.svg", ".png", "https://x.it/a.png"]) assert.equal(L.avatarValido(f), false, f);
  assert.equal(L.leggiProfilo("Nome: A\nAvatar: ../../x.png\n").avatar, "");
});

test("la tappa segue le etichette", () => {
  assert.equal(L.tappa(voce([])).avvia[0], "product-manager");
  assert.equal(L.tappa(voce(["requisiti-da-rivedere"])).avvia[0], "architect");
  assert.equal(L.tappa(voce(["requisiti-da-rivedere", "piano-da-approvare"])).dove, "piano");
  assert.equal(L.tappa(voce(["requisiti-da-rivedere", "agente-progetta"])).tocca, "agente");
  assert.equal(L.tappa(voce(["agente-coordina", "piano-da-approvare"])).dove, "project-manager");
  assert.equal(L.tappa(voce(["agente-rilascio"], { pr: true })).dove, "devops");
  assert.deepEqual(L.tappa(voce([], { pr: true })).avvia, ["qa", "reviewer", "devops", "developer"]);
  assert.equal(L.tappa(voce([], { pr: true })).dove, "merge");
  assert.equal(L.tappa(voce([], { pr: true, bozza: true })).avvia[0], "qa");
  assert.equal(L.tappa(voce(["piano-da-approvare"])).avvia[0], "developer");
  assert.equal(L.tappa(voce(["agente-sviluppa"])).dove, "developer");
  assert.equal(L.tappa(voce(["agente-sviluppa"], { pr: true })).dove, "developer");
});

test("una issue già sviluppata non fa ripartire il Developer", () => {
  assert.deepEqual(L.issueChiuse("Fixes #12\ncloses: #3, vedi #4, prefixes #5"), [12, 3]);
  assert.deepEqual(L.issueChiuse(null), []);
  const issue = voce(["piano-da-approvare"], { numero: 12 });
  const pr = voce([], { pr: true, numero: 13, chiude: [12] });
  assert.equal(L.tappa(issue, [], [issue, pr]).avvia.includes("developer"), false);
  assert.equal(L.tappa({ ...issue, numero: 14 }, [], [issue, pr]).avvia[0], "developer");
});

test("un agente già partito non si può avviare di nuovo", () => {
  const lancio = (stato) => [{ workflow: L.percorsoWorkflow("architect"), stato, titolo: "Architect #7" }];
  const v = voce(["requisiti-da-rivedere"], { numero: 7 });
  assert.equal(L.tappa(v, lancio("in_progress")).avvia.length, 0);
  assert.equal(L.tappa(v, lancio("in_progress")).tocca, "agente");
  assert.equal(L.tappa({ ...v, numero: 17 }, lancio("in_progress")).avvia[0], "architect");
  assert.equal(L.tappa(v, lancio("completed")).avvia[0], "architect");
});

test("lo stato dell'agente ignora le esecuzioni saltate", () => {
  const fine = (conclusione) => ({ stato: "completed", conclusione });
  assert.equal(L.statoAgente([], false).stato, "assente");
  assert.equal(L.statoAgente([fine("skipped")], true).testo, "Pronto, mai avviato");
  assert.equal(L.statoAgente([fine("skipped"), fine("failure")], true).stato, "errore");
  assert.equal(L.statoAgente([{ stato: "queued", conclusione: null }, fine("failure")], true).stato, "lavoro");
});
