"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("./logica.js");

const voce = (etichette, altro = {}) => ({ pr: false, bozza: false, etichette, ...altro });

test("la richiesta senza un campo obbligatorio dice che cosa manca", () => {
  const piena = { titolo: "T", obiettivo: "O", accettazione: "A", vincoli: "" };
  assert.equal(L.controllaRichiesta(piena), "");
  assert.equal(L.controllaRichiesta({ ...piena, titolo: " ", accettazione: "\n\t" }), "Manca: «Titolo», «Come capiamo che funziona».");
  assert.equal(L.controllaRichiesta({ ...piena, obiettivo: "" }), "Manca: «Che cosa serve».");
});

test("il corpo della richiesta segue il modulo delle issue", () => {
  const corpo = L.corpoRichiesta({ titolo: "T", obiettivo: " uno\r\ndue ", accettazione: "tre", vincoli: "  " });
  assert.equal(corpo, "### Che cosa serve\n\nuno\ndue\n\n### Come capiamo che funziona\n\ntre\n\n### Vincoli e parti da non toccare\n\n_No response_");
});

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
  assert.equal(L.statoAgente([fine("skipped")], true).testo, "Dormiente, mai avviato");
  assert.equal(L.statoAgente([fine("skipped"), fine("failure")], true).stato, "errore");
  assert.equal(L.statoAgente([{ stato: "queued", conclusione: null }, fine("failure")], true).stato, "lavoro");
});

test("il prompt accetta il testo normale e rifiuta quello che l'agente non leggerebbe", () => {
  for (const t of ["", " \n\t ", "a ${{ secrets.X }}", "{{#runtime-import x}}", "a }} b", "a <!-- b -->", "---\nx: 1\n---\ntesto", "a\u0000b", "a\u202eb", "x".repeat(20000)]) {
    assert.notEqual(L.controllaPrompt(t), "", JSON.stringify(t.slice(0, 30)));
  }
  for (const t of ["# Ruolo\r\n\t- Dato/Quando/Allora: {ok} `x` <b>", "testo\n\n---\n\naltro", "x".repeat(19999), "Perché 👩‍💻"]) assert.equal(L.controllaPrompt(t), "", t.slice(0, 30));
  assert.equal(L.pulisciPrompt("\r\na\r\nb  \n\n"), "a\nb\n");
});

test("i prompt del repository si possono salvare dalla pagina senza cambiare", () => {
  const { readFileSync } = require("node:fs");
  const { join } = require("node:path");
  for (const { id } of L.RUOLI) {
    const testo = readFileSync(join(__dirname, "..", L.percorsoPrompt(id)), "utf8");
    assert.equal(L.controllaPrompt(testo), "", id);
    assert.equal(L.pulisciPrompt(testo), testo, id);
  }
});

test("l'icona distingue chi lavora, chi sta partendo e chi dorme", () => {
  const e = (stato, conclusione = null) => ({ stato, conclusione });
  const icona = (...lista) => L.statoAgente(lista, true).icona;
  assert.equal(icona(e("in_progress")), "lavoro");
  assert.equal(icona(e("queued")), "coda");
  assert.equal(icona(e("queued"), e("in_progress")), "lavoro");
  assert.equal(icona(e("completed", "success"), e("in_progress")), "lavoro");
  assert.equal(icona(), "dorme");
  assert.equal(icona(e("completed", "success")), "dorme");
  assert.equal(icona(e("completed", "cancelled")), "dorme");
  assert.equal(icona(e("completed", "timed_out")), "errore");
  assert.equal(L.statoAgente([], false).icona, "assente");
});

test("CA2 ogni campo obbligatorio di soli spazi è segnalato, il vincolo non è obbligatorio", () => {
  for (const vuoto of ["", "   ", "\r\n\t", "\u00a0"]) {
    assert.equal(L.controllaRichiesta({ titolo: vuoto, obiettivo: vuoto, accettazione: vuoto, vincoli: vuoto }),
      "Manca: «Titolo», «Che cosa serve», «Come capiamo che funziona».");
  }
});

test("CA3 il corpo conserva il vincolo scritto e il testo HTML così com'è", () => {
  const corpo = L.corpoRichiesta({ titolo: "T", obiettivo: "<b>o</b>", accettazione: "a", vincoli: " non toccare " });
  assert.equal(corpo, "### Che cosa serve\n\n<b>o</b>\n\n### Come capiamo che funziona\n\na\n\n### Vincoli e parti da non toccare\n\nnon toccare");
});

test("CA4 una issue senza etichette è una richiesta nuova che tocca alla persona", () => {
  const t = L.tappa(voce([], { numero: 42 }));
  assert.equal(t.tocca, "persona");
  assert.equal(t.testo, "Richiesta nuova");
});

test("CA13 la sintesi è il testo sotto «Beneficio», altrimenti la prima riga utile, al massimo di 200 caratteri", () => {
  assert.equal(L.sintesi("Intro\r\n\r\n### Beneficio\r\n\r\nMeno errori.\r\nPiù veloce.\r\n\r\n### Che cosa cambia\r\nTutto"), "Meno errori. Più veloce.");
  assert.equal(L.sintesi("## Titolo\n<!-- nota -->\n\nPrima riga <b>utile</b>\nSeconda"), "Prima riga <b>utile</b>");
  assert.equal(L.sintesi("### Beneficio\n\n_No response_\n\n### Altro\nTesto"), "Testo");
  for (const vuoto of [null, "", " \n\n", "### Beneficio\n"]) assert.equal(L.sintesi(vuoto), "Nessuna descrizione");
  const lunga = L.sintesi("x".repeat(500));
  assert.equal(lunga.length, 200);
  assert.ok(lunga.endsWith("…"));
});

test("la sintesi legge solo i primi 5000 caratteri del corpo", () => {
  assert.equal(L.sintesi(`${"\n".repeat(5000)}Testo oltre il limite`), "Nessuna descrizione");
  assert.ok(L.sintesi("<!--".repeat(100000)).length <= 200);
});

test("CA13 una proposta non tocca ancora a nessuno e non si può avviare", () => {
  const t = L.tappa(voce(["proposta", "agente-progetta"], { numero: 3 }));
  assert.deepEqual([t.tocca, t.avvia], ["proposta", []]);
  assert.equal(L.tappa(voce(["proposta"], { pr: true })).tocca, "persona");
});
