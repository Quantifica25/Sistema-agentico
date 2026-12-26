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
