const test = require("node:test");
const assert = require("node:assert/strict");

/* github.js è uno script da browser: si caricano i pochi oggetti globali che usa. */
global.window = { Logica: require("./logica.js") };
require("./github.js");

const rispondi = (corpo, status) => async () => new Response(JSON.stringify(corpo), { status });

test("CA3 la richiesta nasce con una sola chiamata, senza etichette", async (t) => {
  const chiamate = [];
  t.mock.method(global, "fetch", async (url, opzioni) => {
    chiamate.push([opzioni.method, url, JSON.parse(opzioni.body)]);
    return rispondi({ number: 42, title: "T", html_url: "u", labels: [], updated_at: "d" }, 201)();
  });
  const voce = await window.FonteGitHub.creaRichiesta("T", "C");
  assert.deepEqual(chiamate, [["POST", "https://api.github.com/repos/Quantifica25/Sistema-agentico/issues", { title: "T", body: "C" }]]);
  assert.deepEqual([voce.numero, voce.titolo, voce.url, voce.pr, voce.etichette], [42, "T", "u", false, []]);
});

test("CA6 un rifiuto di GitHub diventa un errore con un messaggio", async (t) => {
  t.mock.method(global, "fetch", rispondi({ message: "no" }, 422));
  await assert.rejects(window.FonteGitHub.creaRichiesta("T", "C"), /rifiutato la richiesta \(422\)/);
});

for (const [caso, risposta] of [
  ["un 500", rispondi({ message: "no" }, 500)],
  ["la rete caduta", async () => { throw new TypeError("rete"); }],
  ["un 201 con il corpo illeggibile", async () => new Response("{", { status: 201 })],
]) {
  test(`CA6 con ${caso} avvisa che la richiesta può essere già nata`, async (t) => {
    t.mock.method(global, "fetch", risposta);
    await assert.rejects(window.FonteGitHub.creaRichiesta("T", "C"), /Non so se la richiesta è stata creata/);
  });
}

test("la sintesi si calcola solo per le proposte", async (t) => {
  for (const [etichette, attesa] of [[["proposta"], "Meno errori."], [["bug"], ""]]) {
    const risposta = { number: 1, title: "T", html_url: "u", body: "Meno errori.", labels: etichette.map((name) => ({ name })), updated_at: "d" };
    t.mock.method(global, "fetch", rispondi(risposta, 201));
    assert.equal((await window.FonteGitHub.creaRichiesta("T", "C")).sintesi, attesa);
  }
});

/* Una issue finta: `letture` sono le risposte successive alle GET, `scritture` lo stato delle altre chiamate. */
function finta(t, letture, scrittura = 200) {
  const chiamate = [];
  t.mock.method(global, "fetch", async (url, opzioni) => {
    chiamate.push([opzioni.method, url.split("/Sistema-agentico")[1], opzioni.body && JSON.parse(opzioni.body)]);
    if (opzioni.method !== "GET") return rispondi({}, scrittura)();
    const [state, ...etichette] = letture.shift();
    return rispondi({ state, labels: etichette.map((name) => ({ name })) }, 200)();
  });
  return chiamate;
}
const aperta = ["open", "proposta"];

test("CA14 accettare rilegge la issue e toglie solo l'etichetta", async (t) => {
  const chiamate = finta(t, [aperta]);
  assert.equal(await window.FonteGitHub.accettaProposta(7), "fatta");
  assert.deepEqual(chiamate, [["GET", "/issues/7", undefined], ["DELETE", "/issues/7/labels/proposta", undefined]]);
});

test("CA15 scartare chiude come non pianificata e non tocca le etichette", async (t) => {
  const chiamate = finta(t, [aperta]);
  assert.equal(await window.FonteGitHub.scartaProposta(7), "fatta");
  assert.deepEqual(chiamate.slice(1), [["PATCH", "/issues/7", { state: "closed", state_reason: "not_planned" }]]);
});

test("una proposta già chiusa o accettata altrove non viene riscritta", async (t) => {
  const chiamate = finta(t, [["closed", "proposta"], ["open"], ["closed"], ["open"]]);
  for (const azione of ["accettaProposta", "scartaProposta"]) {
    assert.equal(await window.FonteGitHub[azione](7), "gia-chiusa");
    assert.equal(await window.FonteGitHub[azione](7), "gia-accettata");
  }
  assert.ok(chiamate.every(([metodo]) => metodo === "GET"));
});

test("un 404 sull'etichetta fa rileggere la issue: se è già tolta non è un errore", async (t) => {
  finta(t, [aperta, ["open"]], 404);
  assert.equal(await window.FonteGitHub.accettaProposta(7), "gia-accettata");
});

test("CA16 se la scrittura è rifiutata la proposta resta e l'errore arriva", async (t) => {
  finta(t, [aperta, aperta], 404);
  await assert.rejects(window.FonteGitHub.accettaProposta(7), /permessi/);
  t.mock.restoreAll();
  finta(t, [aperta], 403);
  await assert.rejects(window.FonteGitHub.scartaProposta(7), /permessi/);
});

test("il merge manda il commit letto, in squash, e vale solo con merged: true", async (t) => {
  const chiamate = [];
  t.mock.method(global, "fetch", async (url, opzioni) => {
    chiamate.push([opzioni.method, url.split("/Sistema-agentico")[1], JSON.parse(opzioni.body)]);
    return rispondi({ merged: true }, 200)();
  });
  await window.FonteGitHub.unisci(15, "abc", false);
  assert.deepEqual(chiamate, [["PUT", "/pulls/15/merge", { sha: "abc", merge_method: "squash" }]]);
});

for (const [caso, risposta, workflow, atteso] of [
  ["409", rispondi({ message: "Head branch was modified" }, 409), false, /cambiata, rileggila/],
  ["403 sui workflow", rispondi({ message: "no" }, 403), true, /permesso Workflows/],
  ["404 sui workflow", rispondi({ message: "no" }, 404), true, /permesso Workflows/],
  ["403", rispondi({ message: "protetto" }, 403), false, /permessi.*protetto Controlla su GitHub/],
  ["405", rispondi({ message: "not mergeable" }, 405), false, /not mergeable Controlla su GitHub/],
  ["500", rispondi({}, 500), false, /Non so se il merge/],
  ["rete caduta", async () => { throw new TypeError("rete"); }, false, /Non so se il merge/],
  ["risposta illeggibile", async () => new Response("{", { status: 200 }), false, /Non so se il merge/],
  ["200 senza merged", rispondi({}, 200), false, /Non so se il merge/],
]) {
  test(`il merge con ${caso} dà il messaggio giusto`, async (t) => {
    t.mock.method(global, "fetch", risposta);
    await assert.rejects(window.FonteGitHub.unisci(15, "abc", workflow), atteso);
  });
}

test("un commento dall'esito incerto lo dice, uno rifiutato riporta il rifiuto", async (t) => {
  t.mock.method(global, "fetch", rispondi({}, 502));
  await assert.rejects(window.FonteGitHub.commenta(7, "x"), /Non so se il commento/);
  t.mock.method(global, "fetch", rispondi({ message: "no" }, 422));
  await assert.rejects(window.FonteGitHub.commenta(7, "x"), /422/);
});

/* Risposte per percorso, senza la query. Ciò che manca risponde con un elenco vuoto. */
function perPercorso(t, risposte) {
  const letti = [];
  t.mock.method(global, "fetch", async (url) => {
    const percorso = url.split("/Sistema-agentico")[1];
    letti.push(percorso);
    const corpo = risposte(percorso.split("?")[0], percorso);
    return corpo instanceof Response ? corpo : rispondi(corpo, 200)();
  });
  return letti;
}

test("se i commenti non si leggono il resto della pagina arriva, con commenti: null", async (t) => {
  global.window.localStorage = undefined;
  perPercorso(t, (p) => {
    if (p === "/issues/comments") return new Response("{}", { status: 500 });
    if (p.startsWith("/git/trees")) return { tree: [] };
    return p === "/actions/runs" ? { workflow_runs: [] } : [];
  });
  const dati = await window.FonteGitHub.carica();
  assert.equal(dati.commenti, null);
  assert.deepEqual(dati.voci, []);
});

const PR = { title: "T", body: "Fixes #7", state: "open", merged: false, draft: false, base: { ref: "main" }, head: { sha: "abc", repo: { full_name: "Quantifica25/Sistema-agentico" } }, mergeable: true, mergeable_state: "clean", changed_files: 1 };
const lettura = (pr) => (p) => {
  if (p === "/pulls/9") return pr;
  if (p === "/pulls/9/files") return [{ filename: "a", status: "added", additions: 1, deletions: 0 }];
  if (p.endsWith("/check-runs")) return { total_count: 1, check_runs: [{ id: 1, name: "t", status: "completed", conclusion: "success" }] };
  if (p.endsWith("/status")) return { total_count: 0, statuses: [] };
  return p === "/issues/7/comments" ? [{ id: 3, issue_url: "x/issues/7", user: { login: "a", type: "User" }, body: "## Validazione" }] : [];
};

test("di una pull request legge anche i commenti delle issue che chiude", async (t) => {
  const letti = perPercorso(t, lettura(PR));
  const r = await window.FonteGitHub.leggiVoce({ numero: 9, pr: true });
  assert.equal(r.completo, true);
  assert.deepEqual([r.voce.sha, r.voce.chiude, r.commenti[0].numero, r.controlli[0].esito], ["abc", [7], 7, "ok"]);
  assert.ok(letti.some((p) => p.startsWith("/commits/abc/check-runs")));
});

test("se mancano file la lettura è incompleta, e un errore la fa fallire tutta", async (t) => {
  perPercorso(t, lettura({ ...PR, changed_files: 2 }));
  assert.equal((await window.FonteGitHub.leggiVoce({ numero: 9, pr: true })).completo, false);
  perPercorso(t, (p) => (p.endsWith("/status") ? new Response("{}", { status: 500 }) : lettura(PR)(p)));
  await assert.rejects(window.FonteGitHub.leggiVoce({ numero: 9, pr: true }));
});
