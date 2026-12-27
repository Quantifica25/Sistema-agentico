/* Regole pure dell'interfaccia: nessun accesso alla rete o alla pagina.
   Si caricano nel browser come `Logica` e nei test con require(). */
(function (radice, crea) {
  if (typeof module === "object" && module.exports) module.exports = crea();
  else radice.Logica = crea();
})(this, function () {
  "use strict";

  // L'ordine è quello della linea di lavoro. `etichetta` avvia l'agente su GitHub.
  const RUOLI = [
    { id: "product-manager", ruolo: "Product Manager", compito: "Trasforma la richiesta in requisiti e compiti", etichetta: "agente-requisiti", su: ["issue"] },
    { id: "architect", ruolo: "Architect", compito: "Progetta l'architettura", etichetta: "agente-progetta", su: ["issue"] },
    { id: "developer", ruolo: "Developer", compito: "Scrive il codice e apre la pull request", etichetta: "agente-sviluppa", su: ["issue", "pr"] },
    { id: "qa", ruolo: "QA", compito: "Verifica il codice rispetto ai requisiti", etichetta: "agente-verifica", su: ["pr"] },
    { id: "reviewer", ruolo: "Reviewer", compito: "Controlla la pull request e segnala i problemi", etichetta: "agente-rivedi", su: ["pr"] },
    { id: "devops", ruolo: "DevOps", compito: "Verifica che la pull request si possa rilasciare", etichetta: "agente-rilascio", su: ["pr"] },
    { id: "project-manager", ruolo: "Project Manager", compito: "Dice a che punto è il lavoro e che cosa lo blocca", etichetta: "agente-coordina", su: ["issue"] },
  ];

  // I valori ammessi sono quelli letti da .github/workflows/shared/modello.md.
  const MODELLI = [
    { id: "haiku", nome: "Haiku", nota: "il più economico" },
    { id: "sonnet", nome: "Sonnet", nota: "equilibrato" },
    { id: "opus", nome: "Opus", nota: "più capace", caro: true },
    { id: "fable", nome: "Fable", nota: "il più capace e costoso", caro: true },
  ];
  const MODELLO_BASE = "sonnet";
  const modelloValido = (id) => MODELLI.some((m) => m.id === id);

  const CARTELLA = ".github/agenti/";
  const percorsoProfilo = (id) => `${CARTELLA}${id}.md`;
  const percorsoPrompt = (id) => `${CARTELLA}prompt/${id}.md`;
  const percorsoAvatar = (file) => `${CARTELLA}avatar/${file}`;
  const percorsoWorkflow = (id) => `.github/workflows/${id}.lock.yml`;

  function controllaNome(nome) {
    const n = nome.trim();
    if (!n) return "Scrivi un nome.";
    if (n.length > 40) return "Il nome può avere al massimo 40 caratteri.";
    // Il nome finisce nelle istruzioni dell'agente e in testo Markdown.
    if (/[<>{}$`*[\]]|\p{C}|\p{Zl}|\p{Zp}/u.test(n)) return "Togli i caratteri speciali: < > { } $ ` * [ ] non sono ammessi.";
    return "";
  }

  const avatarValido = (file) => /^[a-z0-9][a-z0-9-]*\.png$/.test(file);

  function leggiProfilo(testo) {
    const nome = /^Nome:[ \t]*(.+?)[ \t]*$/m.exec(testo)?.[1] ?? "";
    const avatar = /^Avatar:[ \t]*(.+?)[ \t]*$/m.exec(testo)?.[1] ?? "";
    const modello = (/^Modello:[ \t]*(.+?)[ \t]*$/m.exec(testo)?.[1] ?? "").toLowerCase();
    return {
      nome: controllaNome(nome) ? "" : nome,
      avatar: avatarValido(avatar) ? avatar : "",
      // Senza la riga l'agente usa il modello di base; un valore sbagliato lo ferma.
      modello: modello ? (modelloValido(modello) ? modello : "") : MODELLO_BASE,
    };
  }

  function scriviProfilo({ nome, avatar, modello }) {
    const errore = controllaNome(nome);
    if (errore) throw new Error(errore);
    if (!avatarValido(avatar)) throw new Error("Il file dell'avatar non è valido.");
    if (!modelloValido(modello)) throw new Error("Scegli un modello AI.");
    return `Nome: ${nome.trim()}\nAvatar: ${avatar}\nModello: ${modello}\n`;
  }

  const PROMPT_MASSIMO = 20000;
  const pulisciPrompt = (testo) => `${testo.replace(/\r\n?/g, "\n").trim()}\n`;

  /* Il motore degli agenti interpreta le doppie graffe come comandi e scarta
     i commenti HTML e l'intestazione tra due righe "---". */
  function controllaPrompt(testo) {
    const t = pulisciPrompt(testo);
    if (!t.trim()) return "Scrivi il prompt: senza testo l'agente non sa che cosa fare.";
    if (t.length > PROMPT_MASSIMO) return `Il prompt può avere al massimo ${PROMPT_MASSIMO.toLocaleString("it")} caratteri. Ora sono ${t.length.toLocaleString("it")}.`;
    if (/\{\{|\}\}/.test(t)) return "Togli le doppie parentesi graffe: verrebbero lette come comandi.";
    if (t.includes("<!--")) return "Togli i commenti «<!--»: l'agente non li leggerebbe.";
    if (/^---\s*$/m.test(t.split("\n", 1)[0])) return "Togli i trattini dalla prima riga: l'agente non leggerebbe il testo che segue.";
    if (/[^\P{Cc}\n\t]|[\u202a-\u202e\u2066-\u2069]/u.test(t)) return "Il testo contiene caratteri invisibili non ammessi. Incollalo di nuovo come testo semplice.";
    return "";
  }

  const titoloPrompt = (ruolo) => `Aggiorna il prompt dell'agente: ${ruolo}`;

  // Etichette e ordine seguono il modulo .github/ISSUE_TEMPLATE/richiesta.yml.
  const CAMPI_RICHIESTA = [
    { id: "titolo", etichetta: "Titolo", obbligatorio: true },
    { id: "obiettivo", etichetta: "Che cosa serve", obbligatorio: true },
    { id: "accettazione", etichetta: "Come capiamo che funziona", obbligatorio: true },
    { id: "vincoli", etichetta: "Vincoli e parti da non toccare" },
  ];

  function controllaRichiesta(richiesta) {
    const mancano = CAMPI_RICHIESTA.filter((c) => c.obbligatorio && !richiesta[c.id].trim()).map((c) => `«${c.etichetta}»`);
    return mancano.length ? `Manca: ${mancano.join(", ")}.` : "";
  }

  /* Lo stesso testo che GitHub compone dal modulo: un campo vuoto diventa "_No response_". */
  const corpoRichiesta = (richiesta) => CAMPI_RICHIESTA.filter((c) => c.id !== "titolo")
    .map((c) => `### ${c.etichetta}\n\n${richiesta[c.id].replace(/\r\n?/g, "\n").trim() || "_No response_"}`)
    .join("\n\n");

  /* La frase mostrata per una proposta: il testo sotto «Beneficio», altrimenti la prima riga utile. */
  function sintesi(corpo) {
    const righe = (corpo || "").slice(0, 5000).replace(/<!--[\s\S]*?-->/g, "").split(/\r\n?|\n/).map((r) => r.trim());
    const titolo = (r) => /^#{1,6}\s/.test(r);
    const utile = (r) => r && !titolo(r) && r !== "_No response_" && !/^-{3,}$/.test(r);
    const inizio = righe.findIndex((r) => titolo(r) && /^#+\s*beneficio\s*:?$/i.test(r));
    let sotto = [];
    if (inizio >= 0) {
      const resto = righe.slice(inizio + 1);
      const fine = resto.findIndex(titolo);
      sotto = resto.slice(0, fine < 0 ? resto.length : fine).filter(utile);
    }
    // Si conta per caratteri interi, per non spezzare le emoji.
    const testo = [...(sotto.join(" ") || righe.find(utile) || "")];
    if (!testo.length) return "Nessuna descrizione";
    return testo.length > 200 ? `${testo.slice(0, 199).join("").trimEnd()}…` : testo.join("");
  }

  function numeroDi(esecuzione) {
    const n = /#(\d+)$/.exec(esecuzione.titolo);
    return n ? Number(n[1]) : null;
  }

  /* Le issue che una pull request chiude, come "Fixes #12" nella sua descrizione. */
  const issueChiuse = (testo) =>
    [...(testo || "").matchAll(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+#(\d+)\b/gi)].map((m) => Number(m[1]));

  /* Dice a che punto è una issue o una pull request, chi deve muoversi
     e quali agenti si possono avviare. GitHub toglie l'etichetta di avvio appena
     l'agente parte: da quel momento lo si riconosce dall'esecuzione aperta,
     se il suo nome finisce con il numero, come "Architect #12". */
  function tappa(voce, esecuzioni = [], voci = [], passaggi = [], adesso) {
    const ha = (e) => voce.etichette.includes(e);
    // Finché una persona non l'accetta, una proposta non è lavoro di nessuno.
    if (!voce.pr && ha("proposta")) return { dove: "proposta", tocca: "proposta", testo: "Proposta", avvia: [] };
    const adatti = RUOLI.filter((r) => r.su.includes(voce.pr ? "pr" : "issue"));
    const attivo = adatti.find((r) => esecuzioni.some((e) => e.workflow === percorsoWorkflow(r.id) && e.stato !== "completed" && numeroDi(e) === voce.numero));
    if (attivo) return { dove: attivo.id, tocca: "agente", testo: "In corso", avvia: [] };
    const richiesto = adatti.find((r) => ha(r.etichetta));
    if (richiesto) return { dove: richiesto.id, tocca: "agente", testo: "Avvio richiesto", avvia: [] };
    const inCorso = piuRecente(passaggi.filter((p) => aperto(p, adesso) && numeriDi(voce).includes(p.numero)));
    if (inCorso) return { dove: inCorso.ruolo, tocca: "agente", testo: "In corso in Claude Code", avvia: [], da: inCorso.ora };
    const persona = (dove, testo, ...avvia) => ({ dove, tocca: "persona", testo, avvia });
    if (voce.pr) {
      return voce.bozza
        ? persona("qa", "Bozza: falla verificare e correggere, poi segnala che è pronta", "qa", "reviewer", "developer")
        : persona("merge", "Controlla la pull request e decidi il merge", "qa", "reviewer", "devops", "developer");
    }
    // Il codice esiste già: riavviare il Developer dalla issue aprirebbe un doppione.
    const sviluppo = voci.find((v) => v.pr && v.chiude.includes(voce.numero));
    if (sviluppo) return { ...persona("sviluppo", `Il lavoro prosegue nella PR ${sviluppo.numero}`, "project-manager"), tocca: "nessuno" };
    if (ha("piano-da-approvare")) return persona("piano", "Leggi l'architettura e, se va bene, fai partire lo sviluppo", "developer", "project-manager");
    if (ha("requisiti-da-rivedere")) return persona("requisiti", "Leggi i requisiti, poi fai partire l'architettura", "architect", "project-manager");
    return persona("inizio", "Richiesta nuova", "product-manager", "project-manager");
  }

  /* `esecuzioni` va dalla più recente alla meno recente. Le esecuzioni saltate
     nascono dalle etichette che non riguardano l'agente e non contano. */
  function statoAgente(esecuzioni, installato) {
    if (!installato) return { stato: "assente", icona: "assente", testo: "Non ancora attivo" };
    const ultima = esecuzioni.find((e) => e.conclusione !== "skipped");
    if (!ultima) return { stato: "attesa", icona: "dorme", testo: "Dormiente, mai avviato" };
    const aperte = esecuzioni.filter((e) => e.stato !== "completed");
    // Con più esecuzioni aperte conta quella già partita.
    const viva = aperte.find((e) => e.stato === "in_progress") || aperte[0];
    if (viva) {
      return viva.stato === "in_progress"
        ? { stato: "lavoro", icona: "lavoro", testo: "Al lavoro", ultima: viva }
        : { stato: "lavoro", icona: "coda", testo: "In partenza", ultima: viva };
    }
    if (ultima.conclusione === "success") return { stato: "attesa", icona: "dorme", testo: "Dormiente", ultima };
    if (ultima.conclusione === "cancelled") return { stato: "attesa", icona: "dorme", testo: "Dormiente, ultimo avvio annullato", ultima };
    return { stato: "errore", icona: "errore", testo: "Ultimo avvio non riuscito", ultima };
  }

  /* Commenti, passaggi di Claude Code e decisioni. Gli orari `adesso` sono in millisecondi. */
  const fidato = (c) => ["OWNER", "MEMBER", "COLLABORATOR"].includes(c.legame);
  const righeDi = (testo) => (testo || "").split(/\r\n?|\n/).map((r) => r.trimEnd());
  const primaRiga = (c) => righeDi(c.testo)[0];

  /* Gli agenti firmano con un'immagine sulla prima riga: non fa parte del testo. */
  function senzaFirma(testo) {
    const righe = righeDi(testo);
    while (righe.length && !righe[0]) righe.shift();
    if (righe[0]?.startsWith("<img ")) {
      righe.shift();
      while (righe.length && !righe[0]) righe.shift();
    }
    return righe.join("\n");
  }

  const titoloConsegna = (testo) => /^## (Requisiti|Architettura|Consegna|Validazione|Revisione|Rilascio)(?:\n|$)/.exec(senzaFirma(testo))?.[1] ?? null;

  function consegne(commenti, numeri) {
    const trovate = {};
    for (const c of commenti) {
      const nome = (fidato(c) || c.bot) && numeri.includes(c.numero) && titoloConsegna(c.testo);
      if (nome && !(Date.parse(trovate[nome]?.creato) > Date.parse(c.creato))) trovate[nome] = c;
    }
    return trovate;
  }

  const TITOLO_PASSAGGI = "### Passaggi della squadra";
  const RIGA_PASSAGGIO = /^- (Product Manager|Architect|Developer|QA|Reviewer|DevOps): (inizio|fine|non riuscito) · (\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?Z)$/;
  const SCADENZA = 60 * 60000;
  const SCARTO_OROLOGI = 5 * 60000;
  const aperto = (p, adesso) => p.esito === "inizio" && adesso - p.ora <= SCADENZA;
  const piuRecente = (passaggi) => passaggi.reduce((a, p) => (!a || p.ora >= a.ora ? p : a), null);
  const numeriDi = (voce) => [voce.numero, ...(voce.chiude || [])];

  function leggiPassaggi(commenti, adesso) {
    const ultimi = new Map();
    for (const c of commenti) {
      if (!fidato(c) || primaRiga(c) !== TITOLO_PASSAGGI) continue;
      for (const riga of righeDi(c.testo)) {
        const [, nome, esito, data] = RIGA_PASSAGGIO.exec(riga) || [];
        const ora = Date.parse(data);
        // Il confronto con la data riscritta scarta i giorni che non esistono, come il 30 febbraio.
        if (Number.isNaN(ora) || new Date(ora).toISOString().slice(0, 16) !== data.slice(0, 16) || ora > adesso + SCARTO_OROLOGI) continue;
        const ruolo = RUOLI.find((r) => r.ruolo === nome).id;
        const chiave = `${c.numero} ${ruolo}`;
        if (!(ultimi.get(chiave)?.ora > ora)) ultimi.set(chiave, { numero: c.numero, ruolo, esito, ora });
      }
    }
    return [...ultimi.values()];
  }

  function passaggioDi(ruoloId, passaggi, adesso) {
    const dirige = ruoloId === "project-manager";
    const suoi = dirige ? passaggi : passaggi.filter((p) => p.ruolo === ruoloId);
    const attivo = piuRecente(suoi.filter((p) => aperto(p, adesso)));
    const scelto = attivo || (!dirige && piuRecente(suoi));
    if (!scelto || scelto.esito !== "inizio") return null;
    return { numero: scelto.numero, ora: scelto.ora, ruolo: scelto.ruolo, scaduto: !attivo };
  }

  function statoConPassaggio(statoGitHub, p) {
    if (statoGitHub.stato === "lavoro" || !p) return statoGitHub;
    return p.scaduto
      ? { stato: "attesa", icona: "dorme", testo: "Nessuna notizia da Claude Code", claude: p }
      : { stato: "lavoro", icona: "lavoro", testo: "Al lavoro in Claude Code", claude: p };
  }

  // La prima riga fissa impedisce che il testo libero passi per un passaggio o una consegna.
  const APPROVATO = "**Approvato dall'interfaccia**";
  const MODIFICHE = "**Modifiche chieste dall'interfaccia**";
  const MODIFICHE_MASSIMO = 60000;

  function controllaModifiche(testo) {
    if (!testo.trim()) return "Scrivi che cosa cambiare.";
    if (testo.length > MODIFICHE_MASSIMO) return `Il testo può avere al massimo ${MODIFICHE_MASSIMO.toLocaleString("it")} caratteri.`;
    return "";
  }

  const commentoModifiche = (testo) => `${MODIFICHE}\n\n${testo.replace(/\r\n?/g, "\n").trim()}`;

  function commentoApprovazione(trovate) {
    const parti = [["Requisiti", "i requisiti"], ["Architettura", "l'architettura"]].filter(([nome]) => trovate[nome]).map(([nome, frase]) => {
      const data = new Date(trovate[nome].creato).toLocaleString("it", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });
      return `${frase} del ${data} UTC (${trovate[nome].url})`;
    });
    if (!parti.length) throw new Error("Non ci sono requisiti né architettura da approvare.");
    return `${APPROVATO}\n\nApprovo ${parti.join(" e ")}.`;
  }

  function decisione(voce, commenti, adesso) {
    const esiti = { [APPROVATO]: "approvata", [MODIFICHE]: "modifiche" };
    let ultima = null;
    for (const c of commenti) {
      if (c.numero !== voce.numero || !fidato(c) || !Object.hasOwn(esiti, primaRiga(c))) continue;
      if (!ultima || Date.parse(c.creato) >= Date.parse(ultima.creato)) ultima = c;
    }
    if (!ultima) return null;
    const numeri = numeriDi(voce);
    const dopo = Date.parse(ultima.creato);
    const superata = Object.values(consegne(commenti, numeri)).some((c) => Date.parse(c.creato) > dopo)
      || leggiPassaggi(commenti, adesso).some((p) => numeri.includes(p.numero) && p.ora > dopo);
    return superata ? null : esiti[primaRiga(ultima)];
  }

  const soloHttps = (url) => (/^https:\/\//.test(url || "") ? url : "");

  function controlli(checkRuns, statuses) {
    /* I job di workflow diversi hanno spesso gli stessi nomi e la stessa app: un giro ne sostituisce un altro
       solo nella stessa suite. Senza la suite non si scarta nulla. */
    const ultimi = new Map();
    for (const r of checkRuns) {
      const chiave = r.check_suite?.id == null ? r : JSON.stringify([r.name, r.app?.id, r.check_suite.id]);
      if (!(ultimi.get(chiave)?.id > r.id)) ultimi.set(chiave, r);
    }
    // Un giro annullato e poi riuscito in un'altra suite non blocca.
    const superato = (r) => r.conclusion === "cancelled"
      && checkRuns.some((s) => s.name === r.name && s.app?.id === r.app?.id && s.id > r.id && s.conclusion === "success");
    const esitoDi = (r) => {
      if (r.status !== "completed") return "in corso";
      return ["success", "neutral", "skipped"].includes(r.conclusion) ? "ok" : "errore";
    };
    const STATI = { success: "ok", pending: "in corso" };
    return [
      ...[...ultimi.values()].filter((r) => !superato(r)).map((r) => ({ nome: r.name, esito: esitoDi(r), url: soloHttps(r.html_url) })),
      ...statuses.map((s) => ({ nome: s.context, esito: STATI[s.state] || "errore", url: soloHttps(s.target_url) })),
    ];
  }

  /* Vuoto solo se si può unire: ogni valore mancante o inatteso diventa un motivo per non farlo. */
  function motiviMerge(pr, elenco, completo) {
    const motivi = [];
    const nomi = (esito) => elenco.filter((c) => c.esito === esito).map((c) => c.nome).join(", ");
    if (completo !== true) motivi.push("Non ho letto tutta la pull request.");
    if (pr.stato !== "open" || pr.unita !== false) motivi.push("La pull request non è aperta o è già stata unita.");
    if (pr.base !== "main") motivi.push("Non va verso il ramo main.");
    if (pr.repo !== "Quantifica25/Sistema-agentico") motivi.push("Il ramo non è di questo repository.");
    if (!pr.sha) motivi.push("Non conosco l'ultimo commit.");
    if (pr.bozza !== false) motivi.push("È ancora una bozza.");
    if (pr.mergeable === false) motivi.push("Ha conflitti con main.");
    else if (pr.mergeable !== true) motivi.push("GitHub sta ancora calcolando se si può unire: riapri tra poco.");
    else if (pr.bozza === false && !["clean", "unstable", "has_hooks"].includes(pr.statoUnione)) {
      motivi.push(pr.statoUnione === "blocked"
        ? "La protezione di main blocca il merge: serve il controllo «Agenti compilati» riuscito."
        : `GitHub non la considera pronta (stato «${pr.statoUnione}»).`);
    }
    if (!elenco.length) motivi.push("Non ha nessun controllo.");
    if (nomi("in corso")) motivi.push(`Controlli ancora in corso: ${nomi("in corso")}.`);
    if (nomi("errore")) motivi.push(`Controlli non riusciti: ${nomi("errore")}.`);
    return motivi;
  }

  // Quanto a lungo un'azione fatta dalla pagina zittisce la voce che tocca.
  const SILENZIO = 120000;

  /* Quali voci appena passate alla persona meritano un avviso. `noti` sono quelle già viste da questa scheda,
     `registro` quelle già avvisate (o zittite) da qualunque scheda: l'ora dell'avviso o quella di fine silenzio,
     in millisecondi, con `via` se durante il silenzio la voce è passata ad altri. */
  function daAvvisare({ noti, registro, voci, certo, inizio, adesso }) {
    // Con dati incerti non si cambia nulla: si riprova alla prossima lettura.
    if (!certo) return { noti, registro, nuove: [] };
    const contate = voci.filter((v) => v.tappa.tocca === "persona");
    const numeri = contate.map((v) => v.numero);
    const tenute = {};
    for (const [n, riga] of Object.entries(registro)) {
      const ora = riga.ora ?? riga;
      // Una lettura partita prima dell'azione non dice nulla su ciò che è successo dopo.
      const recente = inizio >= ora - SILENZIO;
      if (numeri.includes(Number(n))) {
        // Vista agli agenti e tornata a silenzio scaduto: è di nuovo una novità.
        if (!(riga.via && inizio > ora)) tenute[n] = recente ? ora : riga;
      } else if (!(inizio > ora)) {
        // Si dimentica solo dopo una lettura partita a silenzio scaduto; prima si segna che è passata ad altri.
        tenute[n] = recente && ora > adesso ? { ora, via: true } : riga;
      }
    }
    const nuove = noti === null ? [] : contate.filter((v) => !noti.includes(v.numero) && !(v.numero in tenute));
    for (const v of nuove) tenute[v.numero] = adesso;
    return { noti: numeri, registro: tenute, nuove };
  }

  return { SILENZIO, daAvvisare, fidato, senzaFirma, titoloConsegna, consegne, leggiPassaggi, passaggioDi, statoConPassaggio, decisione, commentoApprovazione, commentoModifiche, controllaModifiche, controlli, motiviMerge, RUOLI, MODELLI, percorsoProfilo, percorsoPrompt, percorsoAvatar, percorsoWorkflow, controllaNome, avatarValido, leggiProfilo, scriviProfilo, pulisciPrompt, controllaPrompt, titoloPrompt, controllaRichiesta, corpoRichiesta, sintesi, tappa, issueChiuse, numeroDi, statoAgente };
});
