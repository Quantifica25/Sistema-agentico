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
  function tappa(voce, esecuzioni = [], voci = []) {
    const ha = (e) => voce.etichette.includes(e);
    // Finché una persona non l'accetta, una proposta non è lavoro di nessuno.
    if (!voce.pr && ha("proposta")) return { dove: "proposta", tocca: "proposta", testo: "Proposta", avvia: [] };
    const adatti = RUOLI.filter((r) => r.su.includes(voce.pr ? "pr" : "issue"));
    const attivo = adatti.find((r) => esecuzioni.some((e) => e.workflow === percorsoWorkflow(r.id) && e.stato !== "completed" && numeroDi(e) === voce.numero));
    if (attivo) return { dove: attivo.id, tocca: "agente", testo: "In corso", avvia: [] };
    const richiesto = adatti.find((r) => ha(r.etichetta));
    if (richiesto) return { dove: richiesto.id, tocca: "agente", testo: "Avvio richiesto", avvia: [] };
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

  return { RUOLI, MODELLI, percorsoProfilo, percorsoPrompt, percorsoAvatar, percorsoWorkflow, controllaNome, avatarValido, leggiProfilo, scriviProfilo, pulisciPrompt, controllaPrompt, titoloPrompt, controllaRichiesta, corpoRichiesta, sintesi, tappa, issueChiuse, numeroDi, statoAgente };
});
