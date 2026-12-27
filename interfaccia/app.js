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
  // Issue appena create: GitHub può impiegare un po' a metterle nell'elenco.
  const create = new Map();
  // Proposte con una scrittura in corso, e appena risolte: una lettura vecchia non deve riportarle.
  const inSospeso = new Set();
  const risolte = new Map();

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

  /* Al lavoro si dice che cosa fa, su quale voce e da quanto. */
  function testoStato(r, s) {
    if (s.icona !== "lavoro") return s.testo;
    const n = L.numeroDi(s.ultima);
    const minuti = Math.max(0, Math.round((Date.now() - new Date(s.ultima.data)) / 60000));
    return `${GESTI[r.id]}${n ? ` #${n}` : ""}, da ${minuti < 1 ? "meno di un minuto" : `${minuti} min`}`;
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

  const statoDi = (r) => L.statoAgente(dati.esecuzioni.filter((e) => e.workflow === L.percorsoWorkflow(r.id)), dati.installati.includes(r.id));

  function schedaAgente(r, grado, frase) {
    const s = statoDi(r);
    return el("button", { type: "button", class: `agente ${s.stato}`, onclick: () => apriAgente(r) },
      el("span", { class: "volto" }, ritrattoDi(r), iconaStato(s.icona)),
      el("strong", {}, nomeDi(r)),
      el("span", { class: "ruolo" }, grado ? `${r.ruolo}, ${grado.toLowerCase()}` : r.ruolo),
      dati.profili[r.id] && el("span", { class: "modello" }, modelloDi(r)?.nome || "Modello non valido"),
      el("span", { class: "stato" }, testoStato(r, s)),
      frase && el("span", { class: "frase" }, frase),
      el("span", { class: "nascosto" }, "Modifica nome, avatar, modello e prompt"));
  }

  function titolo(v) {
    const testo = `${v.titolo} `;
    const numero = el("span", { class: "numero" }, `${v.pr ? "PR" : "Issue"} ${v.numero}`);
    return v.url ? el("a", { href: v.url, target: "_blank", rel: "noopener" }, testo, numero) : el("span", { class: "titolo" }, testo, numero);
  }

  function disegna() {
    const voci = dati.voci.map((v) => ({ ...v, tappa: L.tappa(v, dati.esecuzioni, dati.voci) }));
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
    $("t-tocca").textContent = mie.length ? `Tocca a te: ${mie.length}` : "Tocca a te";
    $("t-tocca").classList.toggle("serve", !!mie.length);
    $("decisioni").replaceChildren(...(mie.length + ferme.length ? [...mie, ...ferme].map(rigaDecisione) : [el("li", { class: "vuoto" }, "Nessuna decisione in sospeso.")]));
    // Un'esecuzione senza numero non si può abbinare a una issue: si mostra da sola.
    const sole = dati.esecuzioni.filter((e) => e.stato !== "completed" && !voci.some((v) => v.numero === L.numeroDi(e)))
      .flatMap((e) => L.RUOLI.filter((r) => L.percorsoWorkflow(r.id) === e.workflow).map((r) => rigaEsecuzione(r, e)));
    const righe = [...loro.map(rigaLavoro), ...sole];
    $("lavori").replaceChildren(...(righe.length ? righe : [el("li", { class: "vuoto" }, "Nessun agente è al lavoro.")]));
    const proposte = voci.filter((v) => v.tappa.tocca === "proposta");
    $("proposte").replaceChildren(...(proposte.length ? proposte.map(rigaProposta) : [el("li", { class: "vuoto" }, "Nessuna proposta. Arrivano quando la squadra finisce un lavoro.")]));
  }

  function rigaProposta(v) {
    const pulsante = (azione, testo, classe) => el("button", {
      type: "button", class: classe, "data-azione": `${azione}-${v.numero}`, disabled: inSospeso.has(v.numero),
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
    return el("li", {},
      el("div", {}, titolo(v), el("p", {}, `${v.tappa.testo}. Aggiornata ${quando(v.aggiornata)}.`)),
      el("span", { class: "azioni" }, ...agenti.map((r) => {
        if (!dati.installati.includes(r.id)) return el("span", { class: "nota" }, `${r.ruolo} non è ancora attivo`);
        // Se il numero manca, l'esecuzione potrebbe riguardare proprio questa voce.
        const incerta = dati.esecuzioni.some((e) => e.workflow === L.percorsoWorkflow(r.id) && e.stato !== "completed" && !L.numeroDi(e));
        if (incerta) return el("span", { class: "nota" }, `${nomeDi(r)} è già al lavoro`);
        return el("button", { type: "button", onclick: () => apriAvvio(r, v) }, ritrattoDi(r), `Avvia ${nomeDi(r)}`);
      })));
  }

  function rigaLavoro(v) {
    const r = L.RUOLI.find((x) => x.id === v.tappa.dove);
    return el("li", {}, ritrattoDi(r), el("div", {}, titolo(v), el("p", {}, `${nomeDi(r)}: ${v.tappa.testo.toLowerCase()}, ${quando(v.aggiornata)}.`)));
  }

  function rigaEsecuzione(r, e) {
    return el("li", {}, ritrattoDi(r), el("div", {},
      el("a", { href: e.url, target: "_blank", rel: "noopener" }, `${nomeDi(r)} è al lavoro`),
      el("p", {}, `Avviato ${quando(e.data)}.`)));
  }

  /* Avvisi */
  function avvisa(testo, link) {
    avvisi++;
    $("avviso-testo").replaceChildren(testo, ...(link ? [" ", el("a", { href: link.url, target: link.fuori && "_blank", rel: "noopener" }, link.testo)] : []));
    $("avviso").hidden = false;
  }

  async function aggiorna() {
    if (inCorso) return;
    inCorso = true;
    $("aggiorna").disabled = true;
    if (!dati) $("stato-dati").textContent = "Leggo il repository…";
    const prima = avvisi;
    try {
      dati = await fonte.carica();
      for (const [numero, { voce, fino }] of create) {
        if (Date.now() > fino || dati.voci.some((v) => v.numero === numero)) create.delete(numero);
        else dati.voci.unshift(voce);
      }
      applicaRisolte();
      disegna();
      const ora = new Date().toLocaleTimeString("it", { hour: "2-digit", minute: "2-digit" });
      $("stato-dati").textContent = esempio ? "Dati di esempio: le modifiche non arrivano al repository" : `${fonte.repo}, aggiornato alle ${ora}`;
      if (!esempio && !dati.installati.length && $("avviso").hidden) {
        avvisa("Gli agenti non sono ancora sul ramo main: compariranno qui dopo il merge della loro pull request.", { url: "?esempio", testo: "Guarda con dati di esempio" });
      }
    } catch (e) {
      // Un errore di lettura non copre una conferma arrivata nel frattempo.
      if (avvisi === prima) avvisa(e.message);
      if (!dati) $("stato-dati").textContent = "Dati non disponibili";
    } finally {
      inCorso = false;
      $("aggiorna").disabled = false;
    }
  }

  function disegnaCollegamento() {
    $("collega").textContent = fonte.collegato() ? "Scollega GitHub" : "Collega GitHub";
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
    try {
      voce = await fonte.creaRichiesta(richiesta.titolo, L.corpoRichiesta(richiesta));
    } finally {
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
    scelta = { ruolo: r, avatar, immagine: "", faccina: F.daNome(avatar) || structuredClone(F.PARTENZA[r.id]) };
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
    $("da-ultima").replaceChildren(s.testo, s.ultima ? `, ${quando(s.ultima.data)}. ` : ".",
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
    const { ruolo, avatar, immagine } = scelta;
    const nome = $("da-nome").value;
    const modello = $("da-modello").value;
    const errore = L.controllaNome(nome);
    if (errore) throw new Error(errore);
    const prima = dati.profili[ruolo.id];
    // Un file già nel repository, come una faccina già salvata, non si ricarica.
    const daCaricare = dati.avatar.includes(avatar) ? "" : immagine;
    if (nome.trim() === prima.nome && avatar === prima.avatar && modello === prima.modello && !daCaricare) return;
    if (!fonte.collegato() && !(await chiediCollegamento())) throw new Error("Non ho salvato: GitHub non è collegato.");
    const esito = await fonte.salvaProfilo(ruolo.id, { nome, avatar, modello, immagine: daCaricare });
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
      const esito = await fonte.salvaPrompt(mio.r.id, testo, mio.sha);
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
    await fonte.avvia(r, v);
    avvisa(`${nomeDi(r)} è stato avviato su «${v.titolo}».`);
    await aggiorna();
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
    $("dc-token").value = "";
    disegnaCollegamento();
  });
  $("collega").addEventListener("click", async () => {
    if (fonte.collegato()) { fonte.scollega(); disegnaCollegamento(); }
    else if (await chiediCollegamento()) aggiorna();
  });

  $("avviso-chiudi").addEventListener("click", () => { $("avviso").hidden = true; });
  for (const b of document.querySelectorAll("[data-chiudi]")) b.addEventListener("click", () => b.closest("dialog").close());
  // Chi aggiorna a mano vuole vedere GitHub com'è ora, anche una proposta appena riaperta.
  $("aggiorna").addEventListener("click", () => { $("avviso").hidden = true; risolte.clear(); aggiorna(); });
  if (esempio) {
    $("collega").hidden = true;
  } else {
    $("dc-crea").href = fonte.urlToken;
    $("dc-repo").textContent = fonte.repo;
    disegnaCollegamento();
    // Senza accesso GitHub consente 60 letture l'ora: in quel caso si aggiorna solo a mano.
    setInterval(() => { if (fonte.collegato() && !document.hidden && !document.querySelector("dialog[open]")) aggiorna(); }, 60000);
  }
  aggiorna();
})();
