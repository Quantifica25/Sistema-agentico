# Interfaccia grafica

La cartella `interfaccia/` contiene una pagina statica, senza dipendenze né compilazione. Mostra il supervisore in cima e, sotto di lui, gli agenti lungo la linea di lavoro, le decisioni che spettano a una persona e i lavori in corso. Un'iconcina sull'avatar dice se l'agente lavora, sta partendo, dorme, ha avuto un errore o non è attivo. Permette di cambiare nome, avatar, modello AI e prompt di ogni agente e di avviarlo. «Nuova richiesta» crea la issue da un modulo nella pagina, senza avviare agenti (serve il token).

- **Aprirla**: basta aprire `interfaccia/index.html` nel browser. Con `?esempio` in fondo all'indirizzo usa dati inventati.
- **Modificare**: per salvare o avviare un agente serve un token GitHub limitato a questo repository. La pagina guida nella creazione. Il token resta nel browser.
- **Profili**: nome, avatar e modello sono salvati in `.github/agenti/`. Se `main` è protetto, la pagina apre una pull request.
- **Prompt**: ruolo e compiti sono in `.github/agenti/prompt/`. La pagina rifiuta i testi che l'agente non leggerebbe per intero e non sovrascrive un prompt cambiato nel frattempo.
- **Test**: `node --test` nella cartella `interfaccia/`.
