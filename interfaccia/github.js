/* Legge e scrive il repository con le API di GitHub. */
(function () {
  "use strict";
  const L = window.Logica;
  const PROPRIETARIO = "Quantifica25";
  const REPO = "Sistema-agentico";
  const RAMO = "main";
  const API = "https://api.github.com";
  const BASE = `/repos/${PROPRIETARIO}/${REPO}`;
  const CHIAVE = "sistema-agentico:token";
  const PROFILI = "sistema-agentico:profili";

  // Lo spazio del browser può mancare o essere bloccato: la pagina funziona lo stesso.
  const memoria = (area) => ({
    leggi(k) { try { return window[area].getItem(k); } catch { return null; } },
    scrivi(k, v) { try { window[area].setItem(k, v); } catch { /* resta in memoria */ } },
    togli(k) { try { window[area].removeItem(k); } catch { /* niente da togliere */ } },
  });
  const scheda = memoria("sessionStorage");
  const computer = memoria("localStorage");
  let token = scheda.leggi(CHIAVE) || computer.leggi(CHIAVE) || "";

  class ErroreGitHub extends Error {
    constructor(messaggio, codice, dettaglio = "") { super(messaggio); this.codice = codice; this.dettaglio = dettaglio; }
  }

  async function chiama(percorso, { metodo = "GET", corpo, chiave = token } = {}) {
    let r;
    try {
      r = await fetch(API + percorso, {
        method: metodo,
        cache: "no-store",
        headers: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          ...(chiave && { Authorization: `Bearer ${chiave}` }),
        },
        body: corpo && JSON.stringify(corpo),
      });
    } catch {
      throw new ErroreGitHub("GitHub non risponde. Controlla la connessione e riprova.", 0);
    }
    if (r.ok) return r.status === 204 ? null : r.json();
    const dettaglio = (await r.json().catch(() => ({}))).message || "";
    if (r.status === 401) throw new ErroreGitHub("Il token non è valido o è scaduto. Collega di nuovo GitHub.", 401);
    if (r.status === 429 || (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0")) {
      const ora = new Date(Number(r.headers.get("x-ratelimit-reset")) * 1000).toLocaleTimeString("it", { hour: "2-digit", minute: "2-digit" });
      const limite = new ErroreGitHub(chiave ? `Troppe richieste a GitHub. Riprova dopo le ${ora}.` : `GitHub limita le letture senza accesso. Collega GitHub, oppure riprova dopo le ${ora}.`, 429);
      const attesa = Number(r.headers.get("retry-after"));
      limite.fino = attesa ? Date.now() + attesa * 1000 : Number(r.headers.get("x-ratelimit-reset")) * 1000;
      throw limite;
    }
    if (r.status === 403 || (r.status === 404 && metodo !== "GET")) throw new ErroreGitHub("Il token non ha i permessi necessari su questo repository.", r.status, dettaglio);
    throw new ErroreGitHub(`GitHub ha rifiutato la richiesta (${r.status}). ${dettaglio}`.trim(), r.status);
  }

  const urlAvatar = (file) => `https://raw.githubusercontent.com/${PROPRIETARIO}/${REPO}/${RAMO}/${L.percorsoAvatar(file)}`;
  const daBase64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

  /* I profili si leggono per impronta del file: finché non cambiano non si riscaricano. */
  async function leggiProfili(file) {
    let noti = {};
    try { noti = JSON.parse(computer.leggi(PROFILI)) || {}; } catch { /* si riscaricano */ }
    const nuovi = {};
    const profili = {};
    await Promise.all(L.RUOLI.map(async ({ id }) => {
      const sha = file.get(L.percorsoProfilo(id));
      if (!sha) return;
      const testo = typeof noti[sha] === "string" ? noti[sha] : daBase64((await chiama(`${BASE}/git/blobs/${sha}`)).content);
      nuovi[sha] = testo;
      profili[id] = L.leggiProfilo(testo);
    }));
    computer.scrivi(PROFILI, JSON.stringify(nuovi));
    return profili;
  }

  const voceDa = (v) => {
    const etichette = v.labels.map((e) => e.name);
    return {
      numero: v.number, titolo: v.title, url: v.html_url, pr: !!v.pull_request, bozza: !!v.draft,
      etichette, chiude: v.pull_request ? L.issueChiuse(v.body) : [], aggiornata: v.updated_at,
      // Serve solo alle proposte: i testi degli altri arrivano da chiunque e non vanno elaborati.
      sintesi: etichette.includes("proposta") ? L.sintesi(v.body) : "",
    };
  };

  // Senza etichette: nessun agente parte.
  async function creaRichiesta(titolo, corpo) {
    try {
      return voceDa(await chiama(`${BASE}/issues`, { metodo: "POST", corpo: { title: titolo, body: corpo } }));
    } catch (e) {
      // Se non è un rifiuto certo la issue può essere nata: riprovare alla cieca può crearne due.
      if (rifiutata(e)) throw e;
      throw new ErroreGitHub("Non so se la richiesta è stata creata. Premi «Aggiorna» e controlla l'elenco prima di riprovare.", e.codice);
    }
  }

  const commentoDa = (c) => ({
    id: c.id, numero: Number(/\/(\d+)$/.exec(c.issue_url)?.[1]), autore: c.user?.login || "", legame: c.author_association,
    bot: c.user?.login === "github-actions[bot]" && c.user.type === "Bot", creato: c.created_at, testo: c.body || "", url: c.html_url,
  });

  async function carica() {
    const [albero, aperte, lanci, commenti] = await Promise.all([
      chiama(`${BASE}/git/trees/${RAMO}?recursive=1`),
      chiama(`${BASE}/issues?state=open&per_page=100`),
      chiama(`${BASE}/actions/runs?per_page=100`),
      // Una sola lettura per tutto il repository. Se manca, il resto della pagina si vede lo stesso.
      chiama(`${BASE}/issues/comments?sort=updated&direction=desc&per_page=100`).then((elenco) => elenco.map(commentoDa)).catch(() => null),
    ]);
    const file = new Map(albero.tree.filter((f) => f.type === "blob").map((f) => [f.path, f.sha]));
    const cartella = L.percorsoAvatar("");
    return {
      profili: await leggiProfili(file),
      avatar: [...file.keys()].filter((p) => p.startsWith(cartella)).map((p) => p.slice(cartella.length)).filter(L.avatarValido),
      installati: L.RUOLI.filter((r) => file.has(L.percorsoWorkflow(r.id))).map((r) => r.id),
      voci: aperte.map(voceDa),
      commenti,
      esecuzioni: lanci.workflow_runs.map((e) => ({
        workflow: e.path.split("@")[0], stato: e.status, conclusione: e.conclusion, url: e.html_url, data: e.created_at, titolo: e.display_title || "",
      })),
    };
  }

  const ramoPrincipale = () => chiama(`${BASE}/branches/${RAMO}`);
  const testoFile = (percorso, testo) => ({ path: percorso, mode: "100644", type: "blob", content: testo });

  /* Un solo commit con tutti i file. Se il ramo è protetto apre una pull request. */
  async function pubblica(ramo, id, file, titolo, descrizione) {
    const albero = await chiama(`${BASE}/git/trees`, { metodo: "POST", corpo: { base_tree: ramo.commit.commit.tree.sha, tree: file } });
    const commit = await chiama(`${BASE}/git/commits`, { metodo: "POST", corpo: { message: titolo, tree: albero.sha, parents: [ramo.commit.sha] } });
    if (!ramo.protected) {
      await chiama(`${BASE}/git/refs/heads/${RAMO}`, { metodo: "PATCH", corpo: { sha: commit.sha } });
      return {};
    }
    const nuovo = `interfaccia/${id}-${Date.now()}`;
    await chiama(`${BASE}/git/refs`, { metodo: "POST", corpo: { ref: `refs/heads/${nuovo}`, sha: commit.sha } });
    const pr = await chiama(`${BASE}/pulls`, { metodo: "POST", corpo: { title: titolo, head: nuovo, base: RAMO, body: `${descrizione} Ha effetto dopo il merge.` } });
    return { pr: pr.html_url };
  }

  const ruoloDi = (id) => L.RUOLI.find((r) => r.id === id).ruolo;

  async function salvaProfilo(id, { nome, avatar, modello, immagine }) {
    const testo = L.scriviProfilo({ nome, avatar, modello });
    const ramo = await ramoPrincipale();
    const file = [testoFile(L.percorsoProfilo(id), testo)];
    if (immagine) {
      const blob = await chiama(`${BASE}/git/blobs`, { metodo: "POST", corpo: { content: immagine.split(",")[1], encoding: "base64" } });
      file.push({ path: L.percorsoAvatar(avatar), mode: "100644", type: "blob", sha: blob.sha });
    }
    return pubblica(ramo, id, file, `Aggiorna il profilo dell'agente: ${ruoloDi(id)}`, `Il profilo dell'agente ${ruoloDi(id)} cambia dall'interfaccia grafica.`);
  }

  async function leggiPrompt(id, ref = RAMO) {
    try {
      const f = await chiama(`${BASE}/contents/${L.percorsoPrompt(id)}?ref=${ref}`);
      return { testo: daBase64(f.content), sha: f.sha };
    } catch (e) {
      if (e.codice === 404) throw new ErroreGitHub("Il prompt di questo agente non è sul ramo main.", 404);
      throw e;
    }
  }

  /* `sha` è la versione aperta nella pagina: se su main è cambiata non si sovrascrive. */
  async function salvaPrompt(id, testo, sha) {
    const errore = L.controllaPrompt(testo);
    if (errore) throw new Error(errore);
    const ramo = await ramoPrincipale();
    if ((await leggiPrompt(id, ramo.commit.sha)).sha !== sha) {
      throw new Error("Il prompt è cambiato su GitHub dopo che l'hai aperto. Copia il tuo testo, premi «Torna al testo pubblicato» e riporta le modifiche.");
    }
    return pubblica(ramo, id, [testoFile(L.percorsoPrompt(id), L.pulisciPrompt(testo))], L.titoloPrompt(ruoloDi(id)), `Il prompt dell'agente ${ruoloDi(id)} cambia dall'interfaccia grafica.`);
  }

  const avvia = (ruolo, voce) =>
    chiama(`${BASE}/issues/${voce.numero}/labels`, { metodo: "POST", corpo: { labels: [ruolo.etichetta] } });

  /* La issue si rilegge prima di scrivere: può essere già stata accettata o chiusa altrove. */
  async function statoProposta(numero) {
    const v = await chiama(`${BASE}/issues/${numero}`);
    if (v.state === "closed") return "gia-chiusa";
    return v.labels.some((e) => e.name === "proposta") ? "aperta" : "gia-accettata";
  }

  async function accettaProposta(numero) {
    const stato = await statoProposta(numero);
    if (stato !== "aperta") return stato;
    try {
      await chiama(`${BASE}/issues/${numero}/labels/proposta`, { metodo: "DELETE" });
    } catch (e) {
      // 404: l'etichetta è sparita nel frattempo, oppure il token non può scrivere.
      const ora = e.codice === 404 ? await statoProposta(numero) : "aperta";
      if (ora === "aperta") throw e;
      return ora;
    }
    return "fatta";
  }

  // L'etichetta resta, così la squadra non ripropone ciò che è stato scartato.
  async function scartaProposta(numero) {
    const stato = await statoProposta(numero);
    if (stato !== "aperta") return stato;
    await chiama(`${BASE}/issues/${numero}`, { metodo: "PATCH", corpo: { state: "closed", state_reason: "not_planned" } });
    return "fatta";
  }

  const PAGINE = 5;

  /* `campo` è il nome dell'elenco quando la risposta porta anche il totale. */
  async function elenco(percorso, campo) {
    const tutti = [];
    for (let pagina = 1; pagina <= PAGINE; pagina++) {
      const risposta = await chiama(`${BASE}/${percorso}?per_page=100&page=${pagina}`);
      const parte = campo ? risposta[campo] : risposta;
      tutti.push(...parte);
      if (parte.length < 100) return { tutti, completo: !campo || tutti.length >= risposta.total_count };
    }
    return { tutti, completo: false };
  }

  // La descrizione di una pull request arriva da chiunque: non deve moltiplicare le letture.
  const CHIUSE_MASSIMO = 5;

  async function leggiVoce({ numero, pr }) {
    const v = await chiama(`${BASE}/${pr ? "pulls" : "issues"}/${numero}`);
    const chiude = pr ? [...new Set(L.issueChiuse(v.body))] : [];
    const voce = {
      numero, pr, chiude, titolo: v.title, testo: v.body || "", autore: v.user?.login || "", creato: v.created_at, url: v.html_url, stato: v.state,
      ...(pr && { unita: v.merged, bozza: v.draft, base: v.base?.ref, repo: v.head?.repo?.full_name, sha: v.head?.sha, mergeable: v.mergeable, statoUnione: v.mergeable_state }),
    };
    const numeri = [numero, ...chiude.slice(0, CHIUSE_MASSIMO)];
    const [discussioni, file, lanci, stati] = await Promise.all([
      Promise.all(numeri.map((n) => elenco(`issues/${n}/comments`))),
      pr ? elenco(`pulls/${numero}/files`) : { tutti: [], completo: true },
      pr ? elenco(`commits/${voce.sha}/check-runs`, "check_runs") : { tutti: [], completo: true },
      pr ? elenco(`commits/${voce.sha}/status`, "statuses") : { tutti: [], completo: true },
    ]);
    return {
      voce,
      commenti: discussioni.flatMap((d) => d.tutti.map(commentoDa)),
      file: file.tutti.map((f) => ({ nome: f.filename, prima: f.previous_filename || "", stato: f.status, piu: f.additions, meno: f.deletions })),
      controlli: L.controlli(lanci.tutti, stati.tutti),
      completo: chiude.length <= CHIUSE_MASSIMO && [...discussioni, file, lanci, stati].every((e) => e.completo)
        && (!pr || file.tutti.length >= v.changed_files),
    };
  }

  const statoVoce = async (numero) => (await chiama(`${BASE}/issues/${numero}`)).state;

  // Solo un rifiuto certo (4xx) esclude che la scrittura sia avvenuta.
  const rifiutata = (e) => e.codice >= 1 && e.codice <= 499;

  async function commenta(numero, testo) {
    try {
      return commentoDa(await chiama(`${BASE}/issues/${numero}/comments`, { metodo: "POST", corpo: { body: testo } }));
    } catch (e) {
      if (rifiutata(e)) throw e;
      throw new ErroreGitHub("Non so se il commento è stato pubblicato. Controlla su GitHub prima di riprovare.", e.codice);
    }
  }

  /* `sha` è il commit letto nella finestra: se la pull request è andata avanti GitHub rifiuta. */
  async function unisci(numero, sha, toccaWorkflow) {
    if (!sha) throw new Error("Non conosco l'ultimo commit: non ho unito nulla.");
    const incerto = "Non so se il merge è avvenuto. Premi «Aggiorna» e controlla prima di riprovare.";
    let esito;
    try {
      esito = await chiama(`${BASE}/pulls/${numero}/merge`, { metodo: "PUT", corpo: { sha, merge_method: "squash" } });
    } catch (e) {
      if (!rifiutata(e)) throw new ErroreGitHub(incerto, e.codice);
      if (e.codice === 409) throw new ErroreGitHub("La pull request è cambiata, rileggila.", 409);
      if ((e.codice === 403 || e.codice === 404) && toccaWorkflow) throw new ErroreGitHub("Il token non ha il permesso Workflows: fai il merge da GitHub.", e.codice);
      throw new ErroreGitHub(`${e.message} ${e.dettaglio} Controlla su GitHub.`.replace(/ +/g, " "), e.codice);
    }
    if (esito?.merged !== true) throw new ErroreGitHub(incerto, 200);
  }

  async function collega(nuovo, ricorda) {
    const repo = await chiama(BASE, { chiave: nuovo });
    if (!repo.permissions?.push) throw new ErroreGitHub("Questo account non può modificare il repository.", 403);
    scollega();
    token = nuovo;
    (ricorda ? computer : scheda).scrivi(CHIAVE, nuovo);
  }

  function scollega() {
    token = "";
    scheda.togli(CHIAVE);
    computer.togli(CHIAVE);
  }

  const parametri = new URLSearchParams({
    name: "Interfaccia Sistema agentico", description: "Richieste, profili e avvio degli agenti", target_name: PROPRIETARIO,
    expires_in: "90", contents: "write", issues: "write", pull_requests: "write", actions: "read",
  });

  window.FonteGitHub = {
    carica, leggiVoce, statoVoce, commenta, unisci, creaRichiesta, salvaProfilo, leggiPrompt, salvaPrompt, avvia, accettaProposta, scartaProposta, collega, scollega, urlAvatar,
    collegato: () => !!token,
    repo: `${PROPRIETARIO}/${REPO}`,
    urlToken: `https://github.com/settings/personal-access-tokens/new?${parametri}`,
  };
})();
