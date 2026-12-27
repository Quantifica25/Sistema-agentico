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

const ORA = Date.parse("2026-12-27T12:00:00Z");
const fa = (minuti) => new Date(ORA - minuti * 60000).toISOString().replace(".000", "");
const commento = (testo, altro) => ({ id: 1, numero: 7, legame: "OWNER", bot: false, creato: fa(30), testo, url: "u", ...altro });
const passaggi = (righe, altro) => commento(`### Passaggi della squadra  \r\nTesto.\r\n\r\n${righe.join("\r\n")}`, altro);

test("i passaggi valgono solo se scritti bene, da chi può scrivere e non nel futuro", () => {
  const riga = `- Developer: inizio · ${fa(10)}`;
  assert.deepEqual(L.leggiPassaggi([passaggi([riga])], ORA), [{ numero: 7, ruolo: "developer", esito: "inizio", ora: ORA - 600000 }]);
  assert.deepEqual(L.leggiPassaggi([passaggi([riga], { legame: "NONE" })], ORA), []);
  assert.deepEqual(L.leggiPassaggi([passaggi([riga], { legame: "CONTRIBUTOR", bot: true })], ORA), []);
  assert.deepEqual(L.leggiPassaggi([commento(`Ciao\n### Passaggi della squadra\n${riga}`)], ORA), []);
  const sbagliate = [`- Capo: inizio · ${fa(1)}`, "- QA: inizio", `- QA: quasi · ${fa(1)}`, "- QA: inizio · 2026-02-30T10:00Z", "- QA: inizio · 2026-13-01T10:00Z", `- QA: inizio · ${fa(-6)}`];
  assert.deepEqual(L.leggiPassaggi([passaggi(sbagliate)], ORA), []);
  assert.equal(L.leggiPassaggi([passaggi([`- QA: inizio · ${fa(-4)}`])], ORA).length, 1);
});

test("conta l'ultimo passaggio, e dopo 60 minuti non si hanno notizie", () => {
  const letti = L.leggiPassaggi([
    passaggi([`- Developer: inizio · ${fa(20)}`, `- QA: inizio · ${fa(61)}`, `- Reviewer: inizio · ${fa(30)}`, `- DevOps: inizio · ${fa(50)}`, `- DevOps: fine · ${fa(40)}`]),
    passaggi([`- Developer: fine · ${fa(5)}`, `- Reviewer: inizio · ${fa(2)}`], { numero: 8 }),
  ], ORA);
  assert.deepEqual(L.passaggioDi("developer", letti, ORA), { numero: 7, ora: ORA - 1200000, ruolo: "developer", scaduto: false });
  assert.equal(L.passaggioDi("qa", letti, ORA).scaduto, true);
  assert.equal(L.passaggioDi("qa", letti, ORA - 120000).scaduto, false);
  assert.equal(L.passaggioDi("reviewer", letti, ORA).numero, 8);
  assert.equal(L.passaggioDi("devops", letti, ORA), null);
  assert.equal(L.passaggioDi("project-manager", letti, ORA).numero, 8);
  assert.equal(L.passaggioDi("project-manager", letti, ORA + 2 * 3600000), null);
});

test("un'esecuzione aperta su GitHub vince sul passaggio", () => {
  const dorme = { stato: "attesa", icona: "dorme", testo: "Dormiente" };
  const gira = { stato: "lavoro", icona: "coda", testo: "In partenza" };
  assert.equal(L.statoConPassaggio(gira, { scaduto: false }), gira);
  assert.equal(L.statoConPassaggio(dorme, null), dorme);
  assert.equal(L.statoConPassaggio(dorme, { scaduto: false }).testo, "Al lavoro in Claude Code");
  assert.equal(L.statoConPassaggio(dorme, { scaduto: true }).icona, "dorme");
});

test("un passaggio aperto porta la voce, o la pull request che la chiude, agli agenti", () => {
  const letti = [{ numero: 7, ruolo: "qa", esito: "inizio", ora: ORA - 60000 }];
  const issue = voce(["piano-da-approvare"], { numero: 7, chiude: [] });
  assert.deepEqual(L.tappa(issue, [], [], letti, ORA), { dove: "qa", tocca: "agente", testo: "In corso in Claude Code", avvia: [], da: ORA - 60000 });
  assert.equal(L.tappa(voce([], { pr: true, numero: 9, chiude: [7] }), [], [], letti, ORA).dove, "qa");
  assert.equal(L.tappa(issue, [], [], letti, ORA + 2 * 3600000).tocca, "persona");
  assert.equal(L.tappa(voce(["proposta"], { numero: 7, chiude: [] }), [], [], letti, ORA).tocca, "proposta");
});

test("una consegna si riconosce anche con la firma, e solo da chi è fidato", () => {
  assert.equal(L.titoloConsegna('<img src="x"> **Bussola** · Product Manager\r\n\r\n## Requisiti\r\nTesto'), "Requisiti");
  assert.equal(L.titoloConsegna("## Architettura"), "Architettura");
  for (const t of ["Vedi:\n## Requisiti", "## Requisiti di legge", "### Requisiti", ""]) assert.equal(L.titoloConsegna(t), null, t);
  const letti = L.consegne([
    commento("## Requisiti\nvecchi", { creato: fa(50) }),
    commento("## Requisiti\nnuovi", { creato: fa(20) }),
    commento("## Requisiti\nfalsi", { creato: fa(1), legame: "NONE" }),
    commento("## Validazione", { legame: "NONE", bot: true, numero: 8 }),
    commento("## Revisione", { numero: 99 }),
  ], [7, 8]);
  assert.deepEqual(Object.keys(letti), ["Requisiti", "Validazione"]);
  assert.equal(letti.Requisiti.testo, "## Requisiti\nnuovi");
});

test("la decisione resta finché non arriva una consegna o un passaggio", () => {
  const v = { numero: 9, chiude: [7] };
  const chiesta = commento(L.commentoModifiche("## Requisiti\nrifalli"), { numero: 9 });
  assert.equal(L.titoloConsegna(chiesta.testo), null);
  assert.equal(L.decisione(v, [chiesta], ORA), "modifiche");
  assert.equal(L.decisione(v, [{ ...chiesta, legame: "NONE" }], ORA), null);
  assert.equal(L.decisione(v, [chiesta, commento("## Consegna", { creato: fa(10) })], ORA), null);
  assert.equal(L.decisione(v, [chiesta, commento("## Consegna", { creato: fa(40) })], ORA), "modifiche");
  assert.equal(L.decisione(v, [chiesta, passaggi([`- Developer: inizio · ${fa(5)}`])], ORA), null);
  const approvata = commento(L.commentoApprovazione({ Requisiti: { creato: fa(60), url: "r" } }), { numero: 9, creato: fa(3) });
  assert.match(approvata.testo, /^\*\*Approvato dall'interfaccia\*\*\n\nApprovo i requisiti del 27 dicembre 2026.*UTC \(r\)\.$/);
  assert.equal(L.decisione(v, [approvata, chiesta], ORA), "approvata");
});

test("la richiesta di modifiche vuota o enorme è rifiutata", () => {
  assert.notEqual(L.controllaModifiche(" \n "), "");
  assert.notEqual(L.controllaModifiche("x".repeat(60001)), "");
  assert.equal(L.controllaModifiche("x"), "");
});

test("dei controlli conta l'ultimo giro, e un esito sconosciuto è un errore", () => {
  const giro = (id, name, conclusion, status = "completed") => ({ id, name, app: { id: 1 }, status, conclusion, html_url: "https://x" });
  const letti = L.controlli([giro(2, "a", "success"), giro(1, "a", "cancelled"), giro(3, "b", "skipped"), giro(4, "c", "stale"), giro(5, "d", null, "queued")],
    [{ context: "Vercel – x", state: "pending", target_url: "javascript:alert(1)" }, { context: "y", state: "error" }]);
  assert.deepEqual(letti.map((c) => c.esito), ["ok", "ok", "errore", "in corso", "in corso", "errore"]);
  assert.equal(letti[4].url, "");
});

test("il merge è ammesso solo se tutto è in ordine", () => {
  const pr = { stato: "open", unita: false, base: "main", repo: "Quantifica25/Sistema-agentico", sha: "abc", bozza: false, mergeable: true, statoUnione: "clean" };
  const ok = [{ nome: "t", esito: "ok" }];
  assert.deepEqual(L.motiviMerge(pr, ok, true), []);
  for (const cambio of [{ stato: "closed" }, { unita: true }, { unita: undefined }, { base: "altro" }, { repo: "x/y" }, { repo: undefined }, { sha: "" }, { bozza: true }, { bozza: undefined },
    { mergeable: null }, { mergeable: false }, { mergeable: undefined }, { statoUnione: "behind" }, { statoUnione: "unknown" }]) {
    assert.equal(L.motiviMerge({ ...pr, ...cambio }, ok, true).length, 1, JSON.stringify(cambio));
  }
  assert.match(L.motiviMerge({ ...pr, statoUnione: "blocked" }, ok, true)[0], /Agenti compilati/);
  assert.equal(L.motiviMerge(pr, ok, false).length, 1);
  assert.equal(L.motiviMerge(pr, [], true).length, 1);
  assert.match(L.motiviMerge(pr, [{ nome: "lento", esito: "in corso" }, { nome: "rotto", esito: "errore" }], true).join(), /lento.*rotto/);
});

test("CA8 l'esempio di SKILL.md si legge così com'è, anche con il piè di pagina", () => {
  const skill = require("node:fs").readFileSync(require("node:path").join(__dirname, "../.claude/skills/squadra/SKILL.md"), "utf8");
  const esempio = /```\n(### Passaggi della squadra\n[\s\S]*?)```/.exec(skill)[1];
  const letti = L.leggiPassaggi([commento(`${esempio}\n---\n_Piè di pagina aggiunto dallo strumento_\n`)], Date.parse("2026-12-27T10:30:00Z"));
  assert.deepEqual(letti.map((p) => [p.ruolo, p.esito]), [["product-manager", "fine"], ["developer", "inizio"]]);
});

// I job dei workflow degli agenti hanno gli stessi nomi (activation, agent, …) e la stessa app.
test("CA17 un job fallito o in corso non è coperto da un omonimo di un altro workflow", () => {
  const giro = (id, suite, status, conclusion) => ({ id, name: "agent", app: { id: 15368 }, check_suite: { id: suite }, status, conclusion, html_url: "https://x" });
  for (const primo of [giro(1, 100, "completed", "failure"), giro(1, 100, "in_progress", null)]) {
    const letti = L.controlli([primo, giro(2, 200, "completed", "skipped")], []);
    assert.ok(letti.some((c) => c.esito !== "ok"), JSON.stringify(letti));
  }
});

test("CA17 tra suite diverse si tiene tutto, salvo un annullato poi riuscito", () => {
  const giro = (id, suite, conclusion, status = "completed") => ({ id, name: "agent", app: { id: 1 }, check_suite: suite && { id: suite }, status, conclusion });
  const esiti = (...giri) => L.controlli(giri, []).map((c) => c.esito);
  assert.deepEqual(esiti(giro(1, 100, "failure"), giro(2, 200, "success")), ["errore", "ok"]);
  assert.deepEqual(esiti(giro(1, 100, "failure"), giro(2, 100, "success")), ["ok"]);
  assert.deepEqual(esiti(giro(1, 100, "cancelled"), giro(2, 200, "success")), ["ok"]);
  assert.deepEqual(esiti(giro(1, 100, "cancelled"), giro(2, 200, "skipped")), ["errore", "ok"]);
  assert.deepEqual(esiti(giro(1, undefined, "failure"), giro(2, undefined, "success")), ["errore", "ok"]);
});

const contata = (numero, tocca = "persona") => ({ numero, tappa: { tocca } });
const avvisi = (dati) => L.daAvvisare({ noti: [], registro: {}, voci: [], certo: true, inizio: 1000, adesso: 2000, ...dati });
const numeriDi = (esito) => esito.nuove.map((v) => v.numero);

test("CA11 avvisa solo le voci che passano alla persona", () => {
  const esito = avvisi({ noti: [1], voci: [contata(1), contata(2), contata(3, "agente"), contata(4)] });
  assert.deepEqual(numeriDi(esito), [2, 4]);
  assert.deepEqual(esito.noti, [1, 2, 4]);
  assert.deepEqual(esito.registro, { 2: 2000, 4: 2000 });
});

test("CA12 nessun avviso al primo caricamento; chi torna dagli agenti può riavvisare", () => {
  const primo = avvisi({ noti: null, voci: [contata(1)] });
  assert.deepEqual(primo, { noti: [1], registro: {}, nuove: [] });
  const via = avvisi({ noti: [1], registro: { 1: 500 }, voci: [contata(1, "agente")] });
  assert.deepEqual(via.registro, {});
  assert.deepEqual(numeriDi(avvisi({ noti: via.noti, registro: via.registro, voci: [contata(1)] })), [1]);
});

test("CA13 una voce zittita non avvisa, anche se compare più tardi", () => {
  const prima = avvisi({ registro: { 7: 122000 }, voci: [] });
  assert.deepEqual(prima.registro, { 7: 122000 });
  assert.deepEqual(numeriDi(avvisi({ registro: prima.registro, voci: [contata(7)], inizio: 61000, adesso: 62000 })), []);
});

test("CA14 ciò che un'altra scheda ha già avvisato non si ripete", () => {
  const una = avvisi({ voci: [contata(2)] });
  assert.deepEqual(numeriDi(avvisi({ registro: una.registro, voci: [contata(2)], inizio: 3000, adesso: 4000 })), []);
  // Una lettura partita prima della registrazione non la cancella.
  assert.deepEqual(avvisi({ registro: una.registro, voci: [], inizio: 1500 }).registro, { 2: 2000 });
});

test("CA15 con dati incerti nulla cambia", () => {
  assert.deepEqual(avvisi({ noti: null, registro: { 1: 1 }, voci: [contata(2)], certo: false }), { noti: null, registro: { 1: 1 }, nuove: [] });
});

test("CA12 dopo Avvia e una scheda sospesa, il ritorno a te avvisa", () => {
  const agli = avvisi({ noti: [5], registro: { 5: 120000 }, voci: [contata(5, "agente")], inizio: 60000, adesso: 61000 });
  const torna = avvisi({ noti: agli.noti, registro: agli.registro, voci: [contata(5)], inizio: 3600000, adesso: 3601000 });
  assert.deepEqual(numeriDi(torna), [5]);
});

test("CA20 nessun service worker, push, innerHTML o risorsa esterna negli script", () => {
  const fs = require("node:fs");
  for (const file of ["app.js", "testo.js", "logica.js", "index.html"]) {
    const sorgente = fs.readFileSync(`${__dirname}/${file}`, "utf8");
    assert.doesNotMatch(sorgente, /serviceWorker|PushManager|\.innerHTML|insertAdjacentHTML|<script[^>]+src="(https?:)?\/\//, file);
  }
});

test("CA12 con gli avvisi spenti il registro si ripulisce, e il ritorno poi avvisa", () => {
  const spenti = avvisi({ noti: null, registro: { 5: 500 }, voci: [contata(5, "agente")] });
  assert.deepEqual(spenti.registro, {});
  assert.deepEqual(numeriDi(avvisi({ noti: spenti.noti, registro: spenti.registro, voci: [contata(5)] })), [5]);
});

test("CA13 un'azione confermata dalla lettura successiva non avvisa, neppure dopo una lettura in ritardo", () => {
  const ritardo = avvisi({ registro: { 7: 120000 }, voci: [], inizio: 1000 });
  const conferma = avvisi({ registro: ritardo.registro, voci: [contata(7)], inizio: 60000, adesso: 61000 });
  assert.deepEqual([numeriDi(conferma), conferma.registro], [[], { 7: 120000 }]);
});

test("CA14 la lettura vecchia di un'altra scheda non fa ripetere l'avviso", () => {
  const vecchia = avvisi({ registro: { 2: 2000 }, voci: [], inizio: 1500, adesso: 2500 });
  assert.deepEqual(numeriDi(avvisi({ noti: vecchia.noti, registro: vecchia.registro, voci: [contata(2)], inizio: 9000, adesso: 9500 })), []);
});
