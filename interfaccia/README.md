# Interfaccia grafica

La cartella `interfaccia/` contiene una pagina statica, senza dipendenze né compilazione. È fatta a box: in «La squadra» il supervisore sta in cima e sotto ci sono gli agenti in ordine di lavoro; seguono «Tocca a te», «In mano agli agenti» e «Proposte». Un'iconcina sull'avatar dice se l'agente lavora, sta partendo, dorme, ha avuto un errore o non è attivo. Sul telefono (fino a 600 px) gli agenti stanno su due colonne e i tre varchi in una riga sotto. Permette di cambiare nome, avatar, modello AI e prompt di ogni agente e di avviarlo. «Nuova richiesta» crea la issue da un modulo nella pagina, senza avviare agenti (serve il token).

- **Aprirla**: basta aprire `interfaccia/index.html` nel browser. Con `?esempio` in fondo all'indirizzo usa dati inventati.
- **Modificare**: per salvare o avviare un agente serve un token GitHub limitato a questo repository. La pagina guida nella creazione. Il token resta nel browser.
- **Lavoro in Claude Code**: la pagina legge i commenti «Passaggi della squadra» scritti da chi può scrivere nel repository. Un passaggio aperto da più di 60 minuti non conta più come «al lavoro».
- **Tocca a te**: ogni voce si apre in una finestra con descrizione e consegne; per le pull request anche file cambiati e controlli. «Approva» e «Chiedi modifiche» scrivono un commento e non fanno ripartire il lavoro.
- **Testi**: descrizione e consegne si vedono impaginate (titoli, elenchi, grassetti, codice, tabelle). HTML e sintassi non riconosciuta restano testo, le immagini non si caricano e solo gli indirizzi `https` diventano collegamenti, con il dominio in vista se non è github.com (`testo.js`).
- **Avvisi**: «Attiva avvisi», sotto «Tocca a te», chiede il permesso del browser e avvisa quando una voce passa a te e la pagina non è in primo piano o ha una finestra aperta. Servono la pagina aperta e GitHub collegato; il browser può ritardare o sospendere le schede nascoste, e su molti telefoni non permette di inviare avvisi. Il titolo della scheda mostra quante voci aspettano te.
- **Lettura**: con GitHub collegato la pagina si aggiorna ogni 60 secondi, anche a scheda nascosta.
- **Merge**: «Unisci» (squash) si attiva solo per una pull request di questo repository verso `main`, non in bozza, unibile e con tutti i controlli riusciti. Chiede conferma, perché il merge pubblica in produzione.
- **Proposte**: sono le issue con etichetta `proposta`. «Accetta» toglie l'etichetta, senza avviare il lavoro. «Scarta» chiude la issue come non pianificata.
- **Faccine**: volti stilizzati con un segno del mestiere (cuffie, cartellina, casco, cappuccio, lente, toga, casco da astronauta). Nella finestra dell'agente se ne sceglie uno dalla galleria, dove il primo è quello del suo mestiere, e con «Personalizza» si cambiano mestiere, tratti e colori, scritti nel nome del file (`faccina.js`). Le faccine salvate con i nomi `faccina-1-` restano disegnate come prima. Restano il caricamento di un'immagine e la scelta di un avatar esistente.
- **Profili**: nome, avatar e modello sono salvati in `.github/agenti/`. Se `main` è protetto, la pagina apre una pull request.
- **Prompt**: ruolo e compiti sono in `.github/agenti/prompt/`. La pagina rifiuta i testi che l'agente non leggerebbe per intero e non sovrascrive un prompt cambiato nel frattempo.
- **Test**: `node --test` nella cartella `interfaccia/`.
