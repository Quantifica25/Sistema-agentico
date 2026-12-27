(function () {
  "use strict";
  const L = window.Logica;
  const F = window.Faccina;
  const $ = (id) => document.getElementById(id);
  const esempio = "esempio" in document.documentElement.dataset || new URLSearchParams(location.search).has("esempio");
  const fonte = esempio ? window.FonteEsempio : window.FonteGitHub;
  const COSTO = "Può costare fino a 3 $: 2 $ per l'agente e 1 $ per il controllo di sicurezza.";
  const VARCHI = { requisiti: "Requisiti", piano: "Architettura", merge: "Merge" };
  const DOPO = { "product-manager": "requisiti", architect: "piano", devops: "merge" };
  // Che cosa sta facendo ogni agente quando è al lavoro.
  const GESTI = {
    "product-manager": "Scrive i requisiti", architect: "Progetta", developer: "Scrive il codice", qa: "Prova il codice",
    reviewer: "Rivede il codice", devops: "Controlla il rilascio", "project-manager": "Fa il punto",
  };
  const ICONE = {
    lavoro: ["M7 12h.01", "M12 12h.01", "M17 12h.01"],
    coda: ["M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0", "M12 8v4l2.5 1.5"],
    dorme: ["M17.5 14.5A7 7 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8z"],
    errore: ["M12 6.5v7", "M12 17.2h.01"],
    assente: ["M8 12h8"],
  };
  let dati = null;
  let inCorso = false;
  let avvisi = 0;
  let guastoDetto = false;
  // Voci «Tocca a te» già viste da questa scheda, e richieste o salvataggi ancora senza numero.
  let noti = null;
  let scritture = 0;
  // Una lettura chiesta mentre un'altra è in corso, e fino a quando il timer deve aspettare.
  let rilettura = null;
  let sospesoFino = 0;
  let accessoScaduto = false;
  // Issue appena create: GitHub può impiegare un po' a metterle nell'elenco.
  const create = new Map();
  // Proposte con una scrittura in corso, e appena risolte: una lettura vecchia non deve riportarle.
  const inSospeso = new Set();
  const risolte = new Map();
  // Commenti appena scritti: una lettura può non riportarli ancora.
  const recenti = new Map();
  let passaggi = [];
  // La finestra di lettura aperta, le bozze per numero e l'unica scrittura ammessa alla volta.
  let vista = null;
  const bozzeVoce = {};
  let inviando = false;

  /* I testi arrivano da issue pubbliche: si inseriscono sempre come testo, mai come HTML. */
  function el(tag, attributi = {}, ...figli) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attributi)) {
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? "" : v);
    }
    n.append(...figli.filter((f) => f != null && f !== false));
    return n;
  }

  const nomeDi = (r) => dati?.profili[r.id]?.nome || r.ruolo;

  function ritratto(nome, src) {
    const iniziale = el("span", { class: "avatar", "aria-hidden": "true" }, nome.slice(0, 1).toUpperCase());
    if (!src) return iniziale;
    const img = el("img", { class: "avatar", alt: "", src });
    img.addEventListener("error", () => img.replaceWith(iniziale), { once: true });
    return img;
  }
  const ritrattoDi = (r) => {
    const file = dati?.profili[r.id]?.avatar;
    return ritratto(nomeDi(r), file && fonte.urlAvatar(file));
  };

  /* Il disegno è decorativo: lo stato è scritto anche a parole sotto il nome. */
  function iconaStato(tipo) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    for (const d of ICONE[tipo]) {
      const tratto = document.createElementNS("http://www.w3.org/2000/svg", "path");
      tratto.setAttribute("d", d);
      svg.append(tratto);
    }
    return el("span", { class: `segno ${tipo}`, "aria-hidden": "true" }, svg);
  }

  const daQuanto = (data) => {
    const minuti = Math.max(0, Math.round((Date.now() - new Date(data)) / 60000));
    return `da ${minuti < 1 ? "meno di un minuto" : `${minuti} min`}`;
  };

  /* Al lavoro si dice che cosa fa, su quale voce e da quanto. */
  function testoStato(r, s) {
    const p = s.claude;
    if (p?.scaduto) return `Nessuna notizia da Claude Code su #${p.numero}, ultimo avvio ${quando(p.ora)}`;
    if (p) return `${r.id === "project-manager" ? "Dirige la squadra" : GESTI[r.id]} #${p.numero}, ${daQuanto(p.ora)} · Claude Code`;
    if (s.icona !== "lavoro") return s.testo;
    const n = L.numeroDi(s.ultima);
    return `${GESTI[r.id]}${n ? ` #${n}` : ""}, ${daQuanto(s.ultima.data)}`;
  }

  const modelloDi = (r) => L.MODELLI.find((m) => m.id === dati?.profili[r.id]?.modello);

  function quando(iso) {
    const minuti = Math.round((Date.now() - new Date(iso)) / 60000);
    if (minuti < 1) return "adesso";
    const f = new Intl.RelativeTimeFormat("it", { numeric: "auto" });
    if (minuti < 60) return f.format(-minuti, "minute");
    if (minuti < 1440) return f.format(-Math.round(minuti / 60), "hour");
    return f.format(-Math.round(minuti / 1440), "day");
  }

  const statoDi = (r) => L.statoConPassaggio(
    L.statoAgente(dati.esecuzioni.filter((e) => e.workflow === L.percorsoWorkflow(r.id)), dati.installati.includes(r.id)),
    L.passaggioDi(r.id, passaggi, Date.now()));

  function schedaAgente(r, grado, frase) {
    const s = statoDi(r);
    return el("button", { type: "button", class: `agente ${s.stato}`, "data-fuoco": `agente-${r.id}`, onclick: () => apriAgente(r) },
      el("span", { class: "volto" }, ritrattoDi(r), iconaStato(s.icona)),
      el("strong", {}, nomeDi(r)),
      el("span", { class: "ruolo" }, grado ? `${r.ruolo}, ${grado.toLowerCase()}` : r.ruolo),
      dati.profili[r.id] && el("span", { class: "modello" }, modelloDi(r)?.nome || "Modello non valido"),
      el("span", { class: "stato" }, testoStato(r, s)),
      frase && el("span", { class: "frase" }, frase),
      el("span", { class: "nascosto" }, "Modifica nome, avatar, modello e prompt"));
  }

  const numeroVoce = (v) => el("span", { class: "numero" }, `${v.pr ? "PR" : "Issue"} ${v.numero}`);

  function titolo(v) {
    const testo = `${v.titolo} `;
    return v.url ? el("a", { href: v.url, target: "_blank", rel: "noopener", "data-fuoco": `link-${v.numero}` }, testo, numeroVoce(v))
      : el("span", { class: "titolo" }, testo, numeroVoce(v));
  }

  const finestraAperta = () => !!document.querySelector("dialog[open]");

  function calcolaVoci() {
    const adesso = Date.now();
    passaggi = L.leggiPassaggi(dati.commenti || [], adesso);
    return dati.voci.map((v) => ({ ...v, tappa: L.tappa(v, dati.esecuzioni, dati.voci, passaggi, adesso) }));
  }

  /* Il numero in «Tocca a te» e nel titolo della scheda cambia anche con una finestra aperta. */
  function mostraConteggio(voci) {
    const n = voci.filter((v) => v.tappa.tocca === "persona").length;
    $("t-tocca").textContent = n ? `Tocca a te: ${n}` : "Tocca a te";
    $("t-tocca").classList.toggle("serve", !!n);
    document.title = n ? `(${n}) Sistema agentico` : "Sistema agentico";
  }

  function disegna() {
    // La pagina si ridisegna anche da sola: il focus deve restare dov'era.
    const fuoco = document.activeElement?.dataset?.fuoco;
    const voci = calcolaVoci();
    const linea = L.RUOLI.filter((r) => r.id !== "project-manager").flatMap((r) => {
      const nodi = [el("li", {}, schedaAgente(r))];
      const varco = DOPO[r.id];
      if (varco) {
        const n = voci.filter((v) => v.tappa.dove === varco).length;
        nodi.push(el("li", { class: n ? "varco pieno" : "varco" },
          el("span", { class: "rombo" }, el("b", {}, String(n))),
          el("strong", {}, VARCHI[varco]),
          el("span", {}, "decidi tu")));
      }
      return nodi;
    });
    $("linea").replaceChildren(...linea);
    const pm = L.RUOLI.find((r) => r.id === "project-manager");
    $("coordina").replaceChildren(schedaAgente(pm, "Supervisore", "Affida i compiti alla squadra, controlla le consegne e si ferma quando tocca a te."));

    const mie = voci.filter((v) => v.tappa.tocca === "persona");
    const ferme = voci.filter((v) => v.tappa.tocca === "nessuno");
    const loro = voci.filter((v) => v.tappa.tocca === "agente");
    mostraConteggio(voci);
    $("decisioni").replaceChildren(...(mie.length + ferme.length ? [...mie, ...ferme].map(rigaDecisione) : [el("li", { class: "vuoto" }, "Nessuna decisione in sospeso.")]));
    // Un'esecuzione senza numero non si può abbinare a una issue: si mostra da sola.
    const sole = dati.esecuzioni.filter((e) => e.stato !== "completed" && !voci.some((v) => v.numero === L.numeroDi(e)))
      .flatMap((e) => L.RUOLI.filter((r) => L.percorsoWorkflow(r.id) === e.workflow).map((r) => rigaEsecuzione(r, e)));
    const righe = [...loro.map(rigaLavoro), ...sole];
    $("lavori").replaceChildren(...(righe.length ? righe : [el("li", { class: "vuoto" }, "Nessun agente è al lavoro.")]));
    const proposte = voci.filter((v) => v.tappa.tocca === "proposta");
    $("proposte").replaceChildren(...(proposte.length ? proposte.map(rigaProposta) : [el("li", { class: "vuoto" }, "Nessuna proposta. Arrivano quando la squadra finisce un lavoro.")]));
    if (fuoco) {
      const stesso = document.querySelector(`[data-fuoco="${fuoco}"]`);
      if (stesso) stesso.focus({ preventScroll: true });
      else if (fuoco.startsWith("voce-")) $("t-tocca").focus({ preventScroll: true });
    }
  }

  function rigaProposta(v) {
    const pulsante = (azione, testo, classe) => el("button", {
      type: "button", class: classe, "data-azione": `${azione}-${v.numero}`, "data-fuoco": `${azione}-${v.numero}`, disabled: inSospeso.has(v.numero),
      onclick: () => risolvi(v, azione),
    }, testo, el("span", { class: "nascosto" }, ` «${v.titolo}»`));
    return el("li", {}, el("div", {}, titolo(v), el("p", {}, v.sintesi)),
      el("span", { class: "azioni" }, pulsante("accetta", "Accetta", "primario"), pulsante("scarta", "Scarta")));
  }

  async function risolvi(v, azione) {
    const n = v.numero;
    if (inSospeso.has(n)) return;
    inSospeso.add(n);
    disegna();
    try {
      if (!fonte.collegato() && !(await chiediCollegamento())) {
        throw new Error(`Non ho ${azione === "accetta" ? "accettato" : "scartato"} la proposta: GitHub non è collegato.`);
      }
      await taci([n]);
      const esito = await fonte[`${azione}Proposta`](n);
      const chiusa = esito === "gia-chiusa" || (azione === "scarta" && esito === "fatta");
      risolte.set(n, { chiusa, fino: Date.now() + 120000 });
      applicaRisolte();
      const avvio = `Il lavoro non è partito: per avviarlo scrivi /squadra ${n} in Claude Code.`;
      if (esito === "gia-chiusa") avvisa(`La issue ${n} era già chiusa: non ho cambiato nulla.`);
      else if (esito === "gia-accettata") avvisa(`La proposta era già stata accettata${azione === "scarta" ? ": non l'ho scartata" : ""}. ${avvio}`);
      else if (azione === "accetta") avvisa(esempio ? `Proposta di esempio accettata. Non ho scritto nulla su GitHub. ${avvio}` : `Proposta accettata. ${avvio}`);
      else if (esempio) avvisa("Proposta di esempio scartata. Non ho scritto nulla su GitHub.");
      else avvisa("Proposta scartata.", { url: v.url, testo: `Riapri la issue ${n}`, fuori: true });
    } catch (e) {
      avvisa(e.message);
    } finally {
      inSospeso.delete(n);
      disegna();
      // Il pulsante premuto è stato ridisegnato: il focus non deve perdersi, né tornare indietro se è già altrove.
      if (document.activeElement === document.body) {
        ($("proposte").querySelector(`[data-azione="${azione}-${n}"]`) || $("t-proposte")).focus({ preventScroll: true });
      }
    }
  }

  function applicaRisolte() {
    for (const [numero, { chiusa, fino }] of risolte) {
      if (Date.now() > fino) risolte.delete(numero);
      else if (chiusa) dati.voci = dati.voci.filter((v) => v.numero !== numero);
      else dati.voci = dati.voci.map((v) => (v.numero === numero ? { ...v, etichette: v.etichette.filter((e) => e !== "proposta") } : v));
    }
  }

  function rigaDecisione(v) {
    const agenti = v.tappa.avvia.map((id) => L.RUOLI.find((r) => r.id === id));
    const esito = dati.commenti && L.decisione(v, dati.commenti, Date.now());
    const apri = el("button", { type: "button", class: "apri", "data-fuoco": `voce-${v.numero}`, onclick: () => apriVoce(v) }, `${v.titolo} `, numeroVoce(v));
    return el("li", {},
      el("div", {}, apri,
        esito && el("strong", { class: "esito" }, esito === "approvata" ? "Approvata" : "Modifiche chieste"),
        el("p", {}, `${v.tappa.testo}. Aggiornata ${quando(v.aggiornata)}.`)),
      el("span", { class: "azioni" }, ...agenti.map((r) => {
        if (!dati.installati.includes(r.id)) return el("span", { class: "nota" }, `${r.ruolo} non è ancora attivo`);
        // Se il numero manca, l'esecuzione potrebbe riguardare proprio questa voce.
        const incerta = dati.esecuzioni.some((e) => e.workflow === L.percorsoWorkflow(r.id) && e.stato !== "completed" && !L.numeroDi(e));
        if (incerta) return el("span", { class: "nota" }, `${nomeDi(r)} è già al lavoro`);
        return el("button", { type: "button", "data-fuoco": `avvia-${v.numero}-${r.id}`, onclick: () => apriAvvio(r, v) }, ritrattoDi(r), `Avvia ${nomeDi(r)}`);
      })));
  }

  function rigaLavoro(v) {
    const r = L.RUOLI.find((x) => x.id === v.tappa.dove);
    const testo = v.tappa.testo[0].toLowerCase() + v.tappa.testo.slice(1);
    return el("li", {}, ritrattoDi(r), el("div", {}, titolo(v), el("p", {}, `${nomeDi(r)}: ${testo}, ${quando(v.tappa.da || v.aggiornata)}.`)));
  }

  function rigaEsecuzione(r, e) {
    return el("li", {}, ritrattoDi(r), el("div", {},
      el("a", { href: e.url, target: "_blank", rel: "noopener" }, `${nomeDi(r)} è al lavoro`),
      el("p", {}, `Avviato ${quando(e.data)}.`)));
  }

  /* Avvisi */
  function avvisa(testo, link) {
    avvisi++;
    delete $("avviso").dataset.conferma;
    $("avviso-testo").replaceChildren(testo, ...(link ? [" ", el("a", { href: link.url, target: link.fuori && "_blank", rel: "noopener" }, link.testo)] : []));
    $("avviso").hidden = false;
  }

  /* L'esito di un commento o di un merge resta in vista: gli avvisi di lettura non lo coprono. */
  function conferma(testo) {
    avvisa(testo);
    $("avviso").dataset.conferma = "";
  }
  const confermaInVista = () => !$("avviso").hidden && "conferma" in $("avviso").dataset;

  function unisciRecenti() {
    for (const [id, { commento, fino }] of recenti) {
      if (Date.now() > fino) recenti.delete(id);
      else if (!dati.commenti?.some((c) => c.id === id)) dati.commenti = [...(dati.commenti || []), commento];
    }
  }

  /* Notifiche del browser. Nessun loro errore deve fermare la pagina. */
  const SENZA_SUPPORTO = "Questo browser non supporta gli avvisi.";
  const BLOCCATI = "Avvisi bloccati: consentili nelle impostazioni del browser.";
  const NON_INVIA = "Questo browser non riesce a inviare avvisi dalla pagina.";

  /* Se localStorage è bloccato il valore resta in memoria. I dati di esempio non toccano quelli veri. */
  function ricordo(chiave) {
    let copia = null;
    let soloMemoria = esempio;
    return {
      leggi() {
        if (!soloMemoria) try { return localStorage.getItem(chiave); } catch { /* resta la copia */ }
        return copia;
      },
      scrivi(v) {
        copia = v;
        if (esempio) return;
        try {
          if (v === null) localStorage.removeItem(chiave);
          else localStorage.setItem(chiave, v);
          soloMemoria = false;
        } catch {
          soloMemoria = true;
        }
      },
    };
  }
  const preferenza = ricordo("sistema-agentico:avvisi");
  const avvisati = ricordo("sistema-agentico:avvisati");
  let motivo = "";

  const attive = () => !!preferenza.leggi() && window.Notification?.permission === "granted" && fonte.collegato();

  function mostraNotifiche() {
    const permesso = window.Notification?.permission;
    // Il permesso può essere tolto dal browser in qualsiasi momento.
    if (preferenza.leggi() && permesso !== "granted") {
      preferenza.scrivi(null);
      motivo = permesso === "denied" ? BLOCCATI : window.Notification ? "Il permesso per gli avvisi è stato tolto." : SENZA_SUPPORTO;
    }
    if (motivo === BLOCCATI && permesso === "granted") motivo = "";
    const si = attive();
    const pulsante = $("notifiche-comando");
    pulsante.textContent = si ? "Disattiva avvisi" : "Attiva avvisi";
    pulsante.disabled = !fonte.collegato();
    const stato = !fonte.collegato() ? "Collega GitHub per ricevere avvisi."
      : accessoScaduto ? "Letture ferme: ricollega GitHub."
        : si ? "Avvisi attivi."
        : motivo || (!window.Notification ? SENZA_SUPPORTO : permesso === "denied" ? BLOCCATI : "Avvisi spenti.");
    // Riscrivere lo stesso testo lo farebbe rileggere a ogni minuto.
    if ($("notifiche-stato").textContent !== stato) $("notifiche-stato").textContent = stato;
  }

  function spegni(perche) {
    preferenza.scrivi(null);
    motivo = perche;
    mostraNotifiche();
  }

  function manda(titolo, opzioni) {
    try {
      const n = new Notification(titolo, opzioni);
      n.onclick = () => { window.focus(); n.close(); };
      n.onerror = () => spegni(NON_INVIA);
    } catch {
      spegni(NON_INVIA);
    }
  }

  $("notifiche-comando").addEventListener("click", async () => {
    if (attive()) return spegni("");
    if (!window.Notification) return spegni(SENZA_SUPPORTO);
    let permesso = Notification.permission;
    try {
      // I browser più vecchi non restituiscono una promessa: si rilegge il permesso.
      if (permesso !== "granted") permesso = (await Notification.requestPermission()) || Notification.permission;
    } catch {
      return spegni(NON_INVIA);
    }
    if (permesso !== "granted") return spegni(permesso === "denied" ? BLOCCATI : "Non hai dato il permesso: avvisi spenti.");
    motivo = "";
    preferenza.scrivi("1");
    mostraNotifiche();
    manda("Avvisi attivati", { body: "Ti avviso quando una voce passa a te.", tag: "sistema-agentico:conferma" });
  });
  window.addEventListener("focus", mostraNotifiche);

  /* Il registro è condiviso fra le schede: si legge e si scrive una alla volta. */
  async function conRegistro(azione) {
    let fatto = false;
    const esegui = () => {
      fatto = true;
      let registro = {};
      try { registro = JSON.parse(avvisati.leggi()) || {}; } catch { /* si riparte */ }
      const nuovo = azione(registro);
      if (nuovo) avvisati.scrivi(JSON.stringify(nuovo));
    };
    try {
      if (navigator.locks) await navigator.locks.request("sistema-agentico:avvisati", esegui);
      else esegui();
    } catch {
      try { if (!fatto) esegui(); } catch { /* gli avvisi non fermano la pagina */ }
    }
  }

  /* Prima di ogni scrittura da questa pagina: la voce che passa a te per effetto tuo non avvisa. */
  const taci = (numeri) => conRegistro((registro) => {
    for (const n of numeri) registro[n] = Date.now() + L.SILENZIO;
    return registro;
  });

  const nomeVoce = (v) => `${v.pr ? "PR" : "Issue"} ${v.numero}`;

  const controllaNovita = (voci, certo, inizio) => conRegistro((registro) => {
    // Una scheda che non può notificare ripulisce soltanto: segnare voci come avvisate zittirebbe le altre.
    const posso = attive();
    const esito = L.daAvvisare({ noti: posso ? noti : null, registro, voci, certo, inizio, adesso: Date.now() });
    if (certo) noti = esito.noti;
    const { nuove } = esito;
    if (nuove.length && (document.visibilityState !== "visible" || !document.hasFocus() || finestraAperta())) {
      const righe = nuove.slice(0, 5).map((v) => `${nomeVoce(v)}: ${v.titolo}`);
      if (nuove.length > 5) righe.push("e altre…");
      manda(nuove.length > 1 ? `Tocca a te: ${nuove.length} voci` : `Tocca a te: ${nomeVoce(nuove[0])}`,
        { body: nuove.length > 1 ? righe.join("\n") : nuove[0].titolo, tag: nuove.map((v) => v.numero).sort((a, b) => a - b).join(",") });
    }
    return esito.registro;
  });

  /* `auto` è la lettura del timer: se la pagina non è in vista non tocca ciò che si sta leggendo. */
  async function aggiorna({ auto = false, prima = avvisi } = {}) {
    if (inCorso) {
      // La lettura in corso può essere partita prima di una scrittura. Il timer invece ripassa da sé.
      if (!auto) rilettura = { prima };
      return;
    }
    inCorso = true;
    const inVista = () => !auto || (!document.hidden && !finestraAperta());
    if (inVista()) $("aggiorna").disabled = true;
    if (!dati) $("stato-dati").textContent = "Leggo il repository…";
    const inizio = Date.now();
    try {
      dati = await fonte.carica();
      for (const [numero, { voce, fino }] of create) {
        if (Date.now() > fino || dati.voci.some((v) => v.numero === numero)) create.delete(numero);
        else dati.voci.unshift(voce);
      }
      applicaRisolte();
      accessoScaduto = false;
      const senzaPassaggi = dati.commenti === null;
      unisciRecenti();
      const voci = calcolaVoci();
      // Con una finestra aperta basta il conteggio: il resto si ridisegna alla chiusura.
      if (finestraAperta()) mostraConteggio(voci);
      else disegna();
      mostraNotifiche();
      controllaNovita(voci, !senzaPassaggi && !scritture, inizio);
      // Una volta per guasto, non a ogni aggiornamento.
      if (!senzaPassaggi) { if (inVista()) guastoDetto = false; }
      else if (inVista() && !guastoDetto && avvisi === prima && !confermaInVista()) {
        guastoDetto = true;
        avvisa("Lo stato di Claude Code non è disponibile.");
      }
      const ora = new Date().toLocaleTimeString("it", { hour: "2-digit", minute: "2-digit" });
      $("stato-dati").textContent = esempio ? "Dati di esempio: le modifiche non arrivano al repository" : `${fonte.repo}, aggiornato alle ${ora}`;
      if (inVista() && !esempio && !dati.installati.length && $("avviso").hidden) {
        avvisa("Gli agenti non sono ancora sul ramo main: compariranno qui dopo il merge della loro pull request.", { url: "?esempio", testo: "Guarda con dati di esempio" });
      }
    } catch (e) {
      // Insistere non serve: con troppe richieste si aspetta, con il token scaduto ci si ferma.
      if (e.codice === 401) {
        sospesoFino = Infinity;
        accessoScaduto = true;
        mostraNotifiche();
      } else if (e.codice === 429) sospesoFino = e.fino > Date.now() ? e.fino : Date.now() + 15 * 60000;
      // Un errore di lettura non copre una conferma arrivata nel frattempo.
      if (!inVista()) $("stato-dati").textContent = e.message;
      else {
        if (avvisi === prima && !confermaInVista()) avvisa(e.message);
        if (!dati) $("stato-dati").textContent = "Dati non disponibili";
      }
    } finally {
      inCorso = false;
      $("aggiorna").disabled = false;
      const inCoda = rilettura;
      rilettura = null;
      if (inCoda) aggiorna(inCoda);
    }
  }

  function disegnaCollegamento() {
    $("collega").textContent = fonte.collegato() ? "Scollega GitHub" : "Collega GitHub";
    mostraNotifiche();
  }

  /* Le finestre condividono lo stesso invio: blocca il pulsante, mostra l'errore, chiude se riesce. */
  function invio(modulo, pulsante, errore, azione) {
    $(modulo).addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if ($(pulsante).disabled) return;
      $(errore).textContent = "";
      $(pulsante).disabled = true;
      try {
        await azione();
        $(modulo).closest("dialog").close();
      } catch (e) {
        $(errore).textContent = e.message;
        // Se la finestra è stata chiusa durante l'invio, l'errore va mostrato nella pagina.
        if (!$(modulo).closest("dialog").open) avvisa(e.message);
      } finally {
        $(pulsante).disabled = false;
      }
    });
  }

  /* Nuova richiesta. Il testo resta nel modulo finché la pagina è aperta. */
  $("nuova").addEventListener("click", () => $("d-richiesta").showModal());
  $("f-richiesta").addEventListener("input", () => { $("dr-errore").textContent = ""; });
  invio("f-richiesta", "dr-crea", "dr-errore", async () => {
    const richiesta = {
      titolo: $("dr-nome").value.trim(), obiettivo: $("dr-obiettivo").value,
      accettazione: $("dr-accettazione").value, vincoli: $("dr-vincoli").value,
    };
    const errore = L.controllaRichiesta(richiesta);
    if (errore) {
      ["dr-nome", "dr-obiettivo", "dr-accettazione"].map($).find((campo) => !campo.value.trim())?.focus();
      throw new Error(errore);
    }
    if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho creato la richiesta: GitHub non è collegato.");
    let voce;
    $("dr-campi").disabled = true;
    scritture++;
    try {
      voce = await fonte.creaRichiesta(richiesta.titolo, L.corpoRichiesta(richiesta));
      await taci([voce.numero]);
    } finally {
      scritture--;
      $("dr-campi").disabled = false;
    }
    $("f-richiesta").reset();
    create.set(voce.numero, { voce, fino: Date.now() + 120000 });
    if (dati) {
      dati.voci.unshift(voce);
      disegna();
    }
    // La conferma viene dopo l'avvio della lettura: così un suo errore non la copre.
    aggiorna();
    if (esempio) avvisa(`Richiesta di esempio creata: Issue ${voce.numero}. Non ho scritto nulla su GitHub.`);
    else avvisa("Richiesta creata.", { url: voce.url, testo: `Apri la issue ${voce.numero}`, fuori: true });
  });

  /* Un salvataggio può aprire una pull request, che conta fra le voci tue ma l'hai aperta tu. */
  async function salvataggio(azione) {
    scritture++;
    try {
      const esito = await azione();
      const numero = /\d+$/.exec(esito.pr || "");
      if (numero) await taci([Number(numero[0])]);
      return esito;
    } finally {
      scritture--;
    }
  }

  /* Nome, avatar e modello */
  let scelta = null;

  function mostraScelta() {
    const src = scelta.immagine || (scelta.avatar && fonte.urlAvatar(scelta.avatar));
    $("da-anteprima").replaceChildren(ritratto($("da-nome").value.trim() || scelta.ruolo.ruolo, src));
    for (const b of [...$("da-galleria").children, ...$("da-avatar").children]) b.setAttribute("aria-pressed", String(b.dataset.file === scelta.avatar));
  }

  /* Editor della faccina */
  const NOMI_COLORI = { viso: "Colore della pelle", sfondo: "Sfondo", accessorio: "Vestito o accessorio" };

  function mostraControlli() {
    for (const t of F.TRATTI) $(`da-t-${t.id}`).value = scelta.faccina[t.id];
    for (const c of Object.keys(NOMI_COLORI)) $(`da-c-${c}`).value = scelta.faccina.colori[c];
  }

  function cambiaFaccina() {
    scelta.avatar = F.nomeFile(scelta.faccina);
    scelta.immagine = F.png(scelta.faccina);
    $("da-errore").textContent = "";
    mostraScelta();
  }

  $("da-tratti").replaceChildren(...F.TRATTI.map((t) => el("div", {},
    el("label", { for: `da-t-${t.id}` }, t.nome),
    el("select", { id: `da-t-${t.id}`, onchange: (ev) => { scelta.faccina[t.id] = Number(ev.target.value); cambiaFaccina(); } },
      ...t.opzioni.map((nome, i) => el("option", { value: i }, nome))))));
  $("da-colori").replaceChildren(...Object.entries(NOMI_COLORI).map(([c, nome]) => el("label", {},
    el("input", { id: `da-c-${c}`, type: "color", oninput: (ev) => { scelta.faccina.colori[c] = ev.target.value.toLowerCase(); cambiaFaccina(); } }),
    el("span", {}, nome))));
  // Cambia la persona, non il mestiere dell'agente.
  $("da-caso").addEventListener("click", () => {
    scelta.faccina = F.aCaso(F.PARTENZA[scelta.ruolo.id].mestiere);
    mostraControlli();
    cambiaFaccina();
  });

  // Un pulsante rotondo della galleria o degli altri avatar.
  const bottoneAvatar = (file, etichetta, src, scegli) =>
    el("button", { type: "button", "data-file": file, "aria-label": etichetta, onclick: scegli }, ritratto("?", src));

  // Scegliendo un avatar che è una faccina, i controlli passano ai suoi tratti e si può ritoccarla.
  const galleria = F.GALLERIA.map((faccina) =>
    bottoneAvatar(F.nomeFile(faccina), F.descrizione(faccina), F.png(faccina), () => {
      scelta.faccina = structuredClone(faccina);
      mostraControlli();
      cambiaFaccina();
    }));
  const inGalleria = new Set(F.GALLERIA.map(F.nomeFile));

  function notaModello() {
    $("da-nota-modello").textContent = L.MODELLI.find((m) => m.id === $("da-modello").value)?.caro
      ? "Costa di più: può raggiungere il tetto di 2 $ e fermarsi prima di finire." : "";
  }

  function apriAgente(r) {
    const p = dati.profili[r.id];
    const s = statoDi(r);
    const modificabile = !!p;
    const avatar = p?.avatar || "";
    // `prima` è ciò che si è aperto: una lettura in sottofondo non deve far sovrascrivere un profilo cambiato altrove.
    scelta = { ruolo: r, prima: p, avatar, immagine: "", faccina: F.daNome(avatar) || structuredClone(F.PARTENZA[r.id]) };
    mostraControlli();
    // La faccina del mestiere di questo agente è la prima; le altre restano in ordine.
    const sua = F.nomeFile(F.PARTENZA[r.id]);
    $("da-galleria").replaceChildren(...[...galleria].sort((a, b) => (b.dataset.file === sua) - (a.dataset.file === sua)));
    $("da-ruolo").textContent = r.ruolo;
    $("da-compito").textContent = `${r.compito}.`;
    $("da-nome").value = p?.nome || "";
    $("da-file").value = "";
    $("da-modello").value = p?.modello || "";
    notaModello();
    $("da-errore").textContent = $("da-esito").textContent = "";
    let faccine = 0;
    $("da-avatar").replaceChildren(...dati.avatar.filter((file) => !inGalleria.has(file)).map((file) => {
      const faccina = F.daNome(file);
      const etichetta = faccina ? `Faccina salvata ${++faccine}` : `Avatar ${file.replace(".png", "").replaceAll("-", " ")}`;
      return bottoneAvatar(file, etichetta, fonte.urlAvatar(file), () => {
        Object.assign(scelta, { avatar: file, immagine: "" });
        if (faccina) { scelta.faccina = F.daNome(file); mostraControlli(); }
        mostraScelta();
      });
    }));
    $("da-altri").hidden = !$("da-avatar").children.length;
    $("da-ultima").replaceChildren(s.claude ? testoStato(r, s) : s.testo, s.ultima ? `, ${quando(s.ultima.data)}. ` : ".",
      s.ultima?.url ? el("a", { href: s.ultima.url, target: "_blank", rel: "noopener" }, "Apri l'esecuzione") : "");
    $("da-nota").textContent = !modificabile
      ? "Il profilo non è ancora sul ramo main. Potrai modificarlo dopo il merge degli agenti."
      : fonte.collegato() ? "" : "Per salvare ti chiederò prima di collegare GitHub.";
    for (const id of ["da-nome", "da-file", "da-scelte", "da-faccina", "da-modello", "da-salva"]) $(id).disabled = !modificabile;
    mostraScelta();
    $("d-agente").showModal();
  }

  /* Ritaglia al centro e riduce a 256 px, come gli avatar già presenti. */
  async function preparaImmagine(file) {
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error("Non riesco a leggere questa immagine. Usa un file PNG, JPEG o WebP."); }
    const lato = Math.min(bitmap.width, bitmap.height);
    const tela = el("canvas", { width: 256, height: 256 });
    const c = tela.getContext("2d");
    c.imageSmoothingQuality = "high";
    c.drawImage(bitmap, (bitmap.width - lato) / 2, (bitmap.height - lato) / 2, lato, lato, 0, 0, 256, 256);
    bitmap.close();
    return tela.toDataURL("image/png");
  }

  $("da-modello").replaceChildren(el("option", { value: "", disabled: true, hidden: true }, "Scegli un modello"),
    ...L.MODELLI.map((m) => el("option", { value: m.id }, `${m.nome}, ${m.nota}`)));
  $("da-modello").addEventListener("change", notaModello);
  $("da-nome").addEventListener("input", () => { $("da-errore").textContent = ""; mostraScelta(); });
  $("da-file").addEventListener("change", async (ev) => {
    const file = ev.target.files[0];
    const mia = scelta;
    if (!file) return;
    try {
      const immagine = await preparaImmagine(file);
      if (scelta !== mia) return;
      // Un nome di file nuovo evita che GitHub mostri la vecchia immagine.
      Object.assign(scelta, { immagine, avatar: `${mia.ruolo.id}-${Date.now()}.png` });
      $("da-errore").textContent = "";
      mostraScelta();
    } catch (e) {
      $("da-errore").textContent = e.message;
    }
  });

  invio("f-agente", "da-salva", "da-errore", async () => {
    const { ruolo, avatar, immagine, prima } = scelta;
    const nome = $("da-nome").value;
    const modello = $("da-modello").value;
    const errore = L.controllaNome(nome);
    if (errore) throw new Error(errore);
    // Un file già nel repository, come una faccina già salvata, non si ricarica.
    const daCaricare = dati.avatar.includes(avatar) ? "" : immagine;
    if (nome.trim() === prima.nome && avatar === prima.avatar && modello === prima.modello && !daCaricare) return;
    if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho salvato: GitHub non è collegato.");
    const esito = await salvataggio(() => fonte.salvaProfilo(ruolo.id, { nome, avatar, modello, immagine: daCaricare }));
    if (esito.pr) avvisa("Il ramo main è protetto, quindi ho aperto una pull request. La modifica vale dopo il merge.", { url: esito.pr, testo: "Apri la pull request", fuori: true });
    else avvisa(`Profilo salvato: ${nome.trim()}, ${ruolo.ruolo}, usa ${L.MODELLI.find((m) => m.id === modello).nome}.`);
    await aggiorna();
  });

  /* Prompt. Le bozze restano finché la pagina è aperta. */
  const bozze = {};
  let prompt = null;

  function mostraPrompt() {
    const testo = $("dp-testo").value;
    const cambiato = !!prompt.sha && L.pulisciPrompt(testo) !== L.pulisciPrompt(prompt.testo);
    if (cambiato) bozze[prompt.r.id] = { testo, base: prompt.testo, sha: prompt.sha };
    else delete bozze[prompt.r.id];
    $("dp-conta").textContent = prompt.sha ? `${testo.length.toLocaleString("it")} caratteri${cambiato ? ", modifica non salvata" : ""}.` : "";
    $("dp-ripristina").disabled = !cambiato;
  }

  async function caricaPrompt(r, usaBozza) {
    const mio = prompt = { r, testo: "", sha: "" };
    const bozza = usaBozza && bozze[r.id];
    $("dp-errore").textContent = "";
    $("dp-conta").textContent = "Leggo il prompt…";
    $("dp-testo").disabled = $("dp-ripristina").disabled = $("dp-salva").disabled = true;
    try {
      // La bozza conserva la versione da cui è partita: così un cambiamento su main viene notato.
      const letto = bozza ? { testo: bozza.base, sha: bozza.sha } : await fonte.leggiPrompt(r.id);
      if (prompt !== mio) return;
      Object.assign(mio, letto);
      $("dp-testo").value = bozza ? bozza.testo : letto.testo;
      $("dp-testo").disabled = $("dp-salva").disabled = false;
      mostraPrompt();
    } catch (e) {
      if (prompt !== mio) return;
      $("dp-conta").textContent = "";
      $("dp-errore").textContent = e.message;
    }
  }

  function apriPrompt(r) {
    const attesa = dati.voci.find((v) => v.pr && v.titolo === L.titoloPrompt(r.ruolo));
    $("dp-titolo").textContent = `Prompt di ${nomeDi(r)}`;
    $("dp-attesa").replaceChildren(...(attesa ? ["C'è già una modifica in attesa del tuo merge: ", el("a", { href: attesa.url, target: "_blank", rel: "noopener" }, `PR ${attesa.numero}`), ". Qui sotto vedi il testo ancora in uso."] : []));
    $("dp-testo").value = "";
    $("d-prompt").showModal();
    caricaPrompt(r, true);
  }

  $("da-prompt").addEventListener("click", () => apriPrompt(scelta.ruolo));
  $("dp-testo").addEventListener("input", () => { $("dp-errore").textContent = ""; mostraPrompt(); });
  $("dp-ripristina").addEventListener("click", () => caricaPrompt(prompt.r, false));

  invio("f-prompt", "dp-salva", "dp-errore", async () => {
    const mio = prompt;
    const testo = $("dp-testo").value;
    const errore = L.controllaPrompt(testo);
    if (errore) throw new Error(errore);
    if (L.pulisciPrompt(testo) === L.pulisciPrompt(mio.testo)) return;
    if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho salvato: GitHub non è collegato.");
    $("dp-testo").disabled = $("dp-ripristina").disabled = true;
    try {
      const esito = await salvataggio(() => fonte.salvaPrompt(mio.r.id, testo, mio.sha));
      delete bozze[mio.r.id];
      $("da-esito").replaceChildren(...(esito.pr
        ? ["Ho aperto una pull request con il nuovo prompt. Vale dopo il merge. ", el("a", { href: esito.pr, target: "_blank", rel: "noopener" }, "Apri la pull request")]
        : ["Prompt salvato."]));
    } finally {
      if (prompt === mio) $("dp-testo").disabled = $("dp-ripristina").disabled = false;
    }
    aggiorna();
  });

  /* Avvio di un agente */
  let avvio = null;
  function apriAvvio(r, v) {
    avvio = { r, v };
    $("dv-titolo").textContent = `Avviare ${nomeDi(r)}?`;
    const compito = r.id === "developer" && v.pr ? "Corregge la pull request" : r.compito;
    $("dv-voce").textContent = `${compito}: «${v.titolo}».`;
    $("dv-approva").textContent = r.id === "developer" && !v.pr ? "Se lo avvii, approvi i requisiti e l'architettura." : "";
    $("dv-costo").textContent = `${modelloDi(r) ? `Usa ${modelloDi(r).nome}. ` : ""}${COSTO}`;
    $("dv-chiave").textContent = `Senza chiave API l'agente su GitHub non può lavorare. In alternativa scrivi /squadra ${v.numero} in Claude Code.`;
    $("dv-errore").textContent = "";
    $("d-avvia").showModal();
  }
  invio("f-avvia", "dv-si", "dv-errore", async () => {
    const { r, v } = avvio;
    if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho avviato l'agente: GitHub non è collegato.");
    await taci([v.numero]);
    await fonte.avvia(r, v);
    avvisa(`${nomeDi(r)} è stato avviato su «${v.titolo}».`);
    await aggiorna();
  });

  /* Lettura e decisioni su una voce */
  const dataDi = (iso) => new Date(iso).toLocaleString("it", { dateStyle: "medium", timeStyle: "short" });
  const STATI_FILE = { added: "nuovo", modified: "modificato", removed: "eliminato", renamed: "rinominato" };
  const ESITI = { ok: "riuscito", "in corso": "in corso", errore: "non riuscito" };
  const avvisoFinto = esempio ? " Non ho scritto nulla su GitHub." : "";
  const parte = (nome, ...figli) => el("section", { class: "parte" }, el("h3", {}, nome), ...figli);
  const manca = (nome) => el("p", { class: "nota" }, `Manca: ${nome}.`);
  /* Dai dati di `Testo` agli elementi: anche qui tutto entra come testo. */
  const inRiga = (pezzi) => pezzi.map((p) => {
    if (typeof p === "string") return p;
    if (p.t === "b") return el("strong", {}, ...inRiga(p.figli));
    if (p.t === "code") return el("code", {}, p.testo);
    const link = el("a", { href: p.url, title: p.url, target: "_blank", rel: "noopener noreferrer" }, el("bdi", {}, ...inRiga(p.figli)));
    return p.dominio ? el("span", {}, link, " (↗ ", el("bdi", {}, p.dominio), ")") : link;
  });
  // Un riquadro che scorre di lato si raggiunge anche da tastiera.
  const riquadro = (tag, nome, contenuto) => el(tag, { class: "riquadro", tabindex: "0", role: "region", "aria-label": nome }, contenuto);
  function blocco(b) {
    if (b.t === "p") return el("p", {}, ...inRiga(b.figli));
    if (b.t === "h") return el(`h${b.livello}`, {}, ...inRiga(b.figli));
    if (b.t === "grezzo") return el("pre", { class: "grezzo" }, b.testo);
    if (b.t === "pre") return el("div", {}, b.info && el("p", { class: "nota" }, b.info), riquadro("pre", "Codice", b.testo));
    if (b.t === "tabella") {
      const riga = (tag, celle) => el("tr", {}, ...celle.map((c) => el(tag, {}, ...inRiga(c))));
      return riquadro("div", "Tabella", el("table", {},
        el("thead", {}, riga("th", b.testa)), el("tbody", {}, ...b.righe.map((r) => riga("td", r)))));
    }
    // I numeri lunghi non stanno nel margine dell'elenco: vanno dentro la riga.
    return el(b.t, { class: b.voci.some((v) => v.n >= 100) && "lunghi" }, ...b.voci.map((v) => el("li", { value: v.n },
      ...v.figli.flatMap((f) => (typeof f === "object" && ["ul", "ol", "pre"].includes(f.t) ? [blocco(f)] : inRiga([f]))))));
  }

  const testoDi = (nome, c, testo = c && L.senzaFirma(c.testo)) => parte(nome, ...(testo?.trim()
    ? [el("p", { class: "nota" }, `${c.autore}, ${dataDi(c.creato)}`), el("div", { class: "testo" }, ...window.Testo.analizza(testo).map(blocco))]
    : [manca(nome.toLowerCase())]));
  const consegneDi = ({ voce, commenti }) => L.consegne(commenti, [voce.numero, ...voce.chiude]);
  // Il testo conta quanto l'id: un commento può essere modificato sul posto.
  const improntaApprovabile = (letto) => {
    const c = consegneDi(letto);
    return JSON.stringify([c.Requisiti, c.Architettura].map((x) => x && [x.id, x.testo]));
  };
  const motivi = ({ voce, controlli, completo }) => L.motiviMerge(voce, controlli, completo);

  function contenutoVoce(letto) {
    const { voce, file, controlli } = letto;
    const trovate = consegneDi(letto);
    const nomi = voce.pr ? ["Validazione", "Revisione", "Rilascio"] : ["Requisiti", "Architettura"];
    // La firma si toglie solo dalle consegne: la descrizione si mostra com'è.
    const parti = [testoDi("Descrizione", voce, voce.testo), ...nomi.map((nome) => testoDi(nome, trovate[nome]))];
    if (!voce.pr) return parti;
    const perche = motivi(letto);
    return [...parti,
      parte("File cambiati", file.length
        ? el("ul", {}, ...file.map((f) => el("li", {}, `${f.nome}: ${STATI_FILE[f.stato] || f.stato}, +${f.piu} −${f.meno}`)))
        : manca("file cambiati")),
      parte("Controlli", controlli.length
        ? el("ul", {}, ...controlli.map((c) => el("li", { class: c.esito === "errore" && "errore" },
          c.url ? el("a", { href: c.url, target: "_blank", rel: "noopener" }, c.nome) : c.nome, `: ${ESITI[c.esito]}`)))
        : manca("controlli")),
      parte("Merge", ...(perche.length
        ? [el("p", {}, "Non si può unire da qui:"), el("ul", {}, ...perche.map((m) => el("li", {}, m)))]
        : [el("p", {}, "Si può unire.")]))];
  }

  /* I pulsanti dipendono da ciò che si è letto davvero: nel dubbio non si offrono. */
  function abilita() {
    const letto = vista?.letto;
    const aperta = letto?.voce.stato === "open" && letto.completo;
    const trovate = letto && consegneDi(letto);
    $("dq-approva").hidden = !(aperta && !letto.voce.pr && (trovate.Requisiti || trovate.Architettura));
    $("dq-unisci").hidden = !(aperta && letto.voce.pr);
    $("dq-unisci").disabled = inviando || !letto || !!motivi(letto).length;
    $("dq-approva").disabled = $("dq-modifiche").disabled = inviando;
    $("dq-testo").readOnly = inviando;
  }

  async function apriVoce(v) {
    const mia = vista = { v, letto: null };
    const intestazione = (t) => `${v.pr ? "PR" : "Issue"} ${v.numero}: ${t}`;
    $("dq-titolo").textContent = intestazione(v.titolo);
    $("dq-github").href = v.url || `https://github.com/${fonte.repo}`;
    $("dq-stato").textContent = "Carico…";
    $("dq-contenuto").replaceChildren();
    $("dq-testo").value = bozzeVoce[v.numero] || "";
    $("dq-errore").textContent = "";
    abilita();
    $("d-voce").showModal();
    $("d-voce").scrollTop = 0;
    try {
      const letto = await fonte.leggiVoce(v);
      // La finestra può essere cambiata mentre si leggeva.
      if (vista !== mia) return;
      mia.letto = letto;
      $("dq-titolo").textContent = intestazione(letto.voce.titolo);
      $("dq-contenuto").replaceChildren(...contenutoVoce(letto));
      $("dq-stato").textContent = letto.voce.stato !== "open" ? "Questa voce è stata chiusa altrove: premi «Aggiorna»."
        : letto.completo ? "" : "Non sono riuscito a leggere tutto: da qui non puoi approvare né unire. Continua su GitHub.";
      abilita();
    } catch (e) {
      if (vista === mia) $("dq-stato").textContent = `Non riesco a leggere il testo. ${e.message}`;
    }
  }

  const ancoraAperta = (mia) => vista === mia && $("d-voce").open;

  /* Approvazione e richiesta di modifiche sono commenti: la squadra li legge sulla issue. */
  async function decidi(modifiche) {
    if (inviando) return;
    const mia = vista;
    const { numero } = mia.v;
    const testo = $("dq-testo").value;
    const errore = modifiche ? L.controllaModifiche(testo) : "";
    $("dq-errore").textContent = errore;
    if (errore) { $("dq-testo").focus(); return; }
    inviando = true;
    abilita();
    try {
      const corpo = modifiche ? L.commentoModifiche(testo) : L.commentoApprovazione(consegneDi(mia.letto));
      if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho scritto il commento: GitHub non è collegato.");
      // Prima di approvare si rilegge tutto: si approva solo ciò che si è visto.
      const ora = modifiche ? null : await fonte.leggiVoce(mia.v);
      if ((ora ? ora.voce.stato : await fonte.statoVoce(numero)) !== "open") throw new Error("Questa voce è stata chiusa altrove: non ho scritto nulla. Premi «Aggiorna».");
      if (ora && !ora.completo) throw new Error("Non sono riuscito a rileggere tutto: non ho approvato. Continua su GitHub.");
      if (ora && improntaApprovabile(ora) !== improntaApprovabile(mia.letto)) throw new Error("Requisiti o architettura sono cambiati: non ho approvato. Chiudi e riapri la voce per rileggerli.");
      await taci([numero, ...(mia.letto?.voce.chiude || mia.v.chiude)]);
      const commento = await fonte.commenta(numero, corpo);
      // Si toglie solo la bozza inviata: un testo diverso resta.
      if (modifiche && bozzeVoce[numero] === testo) delete bozzeVoce[numero];
      recenti.set(commento.id, { commento, fino: Date.now() + 120000 });
      unisciRecenti();
      disegna();
      // Vale anche per la stessa voce riaperta durante l'invio: si vede la conferma e non si scrive due volte.
      if ($("d-voce").open && vista.v.numero === numero) $("d-voce").close();
      const issue = (mia.v.pr && (mia.letto?.voce.chiude || mia.v.chiude)[0]) || numero;
      conferma(`Commento pubblicato. Il lavoro non è ripartito: scrivi /squadra ${issue} in Claude Code.${avvisoFinto}`);
    } catch (e) {
      if (ancoraAperta(mia)) $("dq-errore").textContent = e.message;
      else avvisa(e.message);
    } finally {
      inviando = false;
      abilita();
    }
  }

  $("dq-testo").addEventListener("input", () => { bozzeVoce[vista.v.numero] = $("dq-testo").value; $("dq-errore").textContent = ""; });
  $("dq-modifiche").addEventListener("click", () => decidi(true));
  $("dq-approva").addEventListener("click", () => decidi(false));

  let daUnire = null;
  $("dq-unisci").addEventListener("click", () => {
    if (inviando) return;
    const { numero, titolo: nome, sha } = vista.letto.voce;
    daUnire = { mia: vista, numero, sha };
    $("dm-domanda").textContent = `Unire la PR ${numero} «${nome}»?`;
    $("dm-errore").textContent = "";
    $("d-merge").showModal();
  });

  invio("f-merge", "dm-si", "dm-errore", async () => {
    const { mia, numero, sha } = daUnire;
    if (inviando) throw new Error("C'è già un invio in corso.");
    inviando = true;
    abilita();
    try {
      if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho unito la pull request: GitHub non è collegato.");
      await taci([numero, ...mia.letto.voce.chiude]);
      // Si rilegge tutto: fra la lettura e la conferma può essere cambiato qualcosa.
      let ora;
      try { ora = await fonte.leggiVoce(mia.v); } catch (e) { throw new Error(`Non ho unito nulla. ${e.message}`); }
      // Chi chiude la conferma prima che il merge parta ha cambiato idea.
      if (!$("d-merge").open) throw new Error(`Merge annullato: non ho unito la PR ${numero}.`);
      if (ora.voce.sha !== sha || motivi(ora).length) throw new Error("La pull request è cambiata o non si può più unire: chiudi e riaprila.");
      await fonte.unisci(numero, sha, ora.file.some((f) => [f.nome, f.prima].some((n) => n.startsWith(".github/workflows/"))));
      risolte.set(numero, { chiusa: true, fino: Date.now() + 120000 });
      applicaRisolte();
      disegna();
      if (ancoraAperta(mia)) $("d-voce").close();
      conferma(`PR ${numero} unita: va in produzione.${avvisoFinto}`);
      aggiorna();
    } catch (e) {
      // Chiusa la conferma, l'esito si vede anche nella finestra rimasta aperta, che copre l'avviso.
      if (!$("d-merge").open && ancoraAperta(mia)) $("dq-errore").textContent = e.message;
      throw e;
    } finally {
      inviando = false;
      abilita();
    }
  });

  /* Collegamento */
  function chiediCollegamento() {
    $("dc-token").value = "";
    $("dc-errore").textContent = "";
    $("d-collega").showModal();
    return new Promise((ok) => $("d-collega").addEventListener("close", () => ok(fonte.collegato()), { once: true }));
  }
  invio("f-collega", "dc-si", "dc-errore", async () => {
    const token = $("dc-token").value.trim();
    if (!token) throw new Error("Incolla il token.");
    await fonte.collega(token, $("dc-ricorda").checked);
    sospesoFino = 0;
    $("dc-token").value = "";
    disegnaCollegamento();
  });
  $("collega").addEventListener("click", async () => {
    if (fonte.collegato()) { fonte.scollega(); disegnaCollegamento(); }
    else if (await chiediCollegamento()) aggiorna();
  });

  // Con una finestra aperta non si ridisegna: lo si fa quando si chiude.
  for (const d of document.querySelectorAll("dialog")) d.addEventListener("close", () => { if (dati) disegna(); });
  $("d-voce").addEventListener("close", () => {
    // Il pulsante della voce può essere stato ridisegnato, o non esserci più.
    (document.querySelector(`[data-fuoco="voce-${vista.v.numero}"]`) || $("t-tocca")).focus({ preventScroll: true });
  });
  // I passaggi scadono anche se non arriva nulla di nuovo.
  setInterval(() => { if (dati && !document.hidden && !finestraAperta()) disegna(); }, 60000);

  $("avviso-chiudi").addEventListener("click", () => { $("avviso").hidden = true; });
  for (const b of document.querySelectorAll("[data-chiudi]")) b.addEventListener("click", () => b.closest("dialog").close());
  // Chi aggiorna a mano vuole vedere GitHub com'è ora, anche una proposta appena riaperta.
  $("aggiorna").addEventListener("click", () => { $("avviso").hidden = true; risolte.clear(); guastoDetto = false; sospesoFino = 0; aggiorna(); });
  if (esempio) {
    $("collega").hidden = true;
    mostraNotifiche();
  } else {
    $("dc-crea").href = fonte.urlToken;
    $("dc-repo").textContent = fonte.repo;
    disegnaCollegamento();
    // Senza accesso GitHub consente 60 letture l'ora: in quel caso si aggiorna solo a mano.
    // Continua a scheda nascosta o con una finestra aperta: servono il titolo e gli avvisi.
    setInterval(() => { if (fonte.collegato() && Date.now() >= sospesoFino) aggiorna({ auto: true }); }, 60000);
  }
  aggiorna();
})();
