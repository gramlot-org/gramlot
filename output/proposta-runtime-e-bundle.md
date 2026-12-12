# Quando conviene separare il runtime dall’applicazione

**Proposta per il team.** Per i servizi in cui il codice cambia spesso e l’ambiente di esecuzione resta stabile, proponiamo di pubblicare il runtime e l’applicazione come due artefatti versionati. Il motivo è operativo. Possiamo mettere in produzione una modifica applicativa usando esattamente il runtime già in servizio. Possiamo anche distribuire una correzione di sicurezza del runtime su più servizi, mantenendo identificabile la versione del codice con cui ciascuno è stato provato.

L’immagine unica resta una buona scelta per un servizio autonomo che viene costruito, provato e rilasciato come un tutt’uno. La domanda per il team è concreta: **quanto spesso abbiamo bisogno di aggiornare una metà tenendo ferma l’altra, e quanto ci costa farlo oggi?**

## Un esempio per discutere la scelta

Immaginiamo cinque strumenti interni che usano lo stesso interprete, lo stesso server e le stesse librerie di sistema. Un lunedì correggiamo una regola di validazione in uno strumento. Il venerdì arriva una patch di sicurezza per l’interprete utilizzato da tutti e cinque.

| Evento | Un’immagine per applicazione, con base condivisa | Immagine runtime e bundle applicativo |
| --- | --- | --- |
| Lunedì, correzione di una regola | La CI produce una nuova immagine dello strumento. Una build ben configurata riusa la base e cambia il layer del codice. Gli altri quattro servizi proseguono come prima. | La CI produce il bundle dello strumento e lo testa con il runtime già in produzione. Nel rilascio cambia soltanto il riferimento al bundle. |
| Venerdì, patch dell’interprete | Aggiorniamo la base e pubblichiamo cinque immagini applicative derivate, eventualmente tramite *rebase*. Verifichiamo e distribuiamo ciascun servizio. | Pubblichiamo un runtime corretto. Per ogni servizio proviamo il suo bundle esistente con quel runtime e promuoviamo la coppia appena verificata. I cinque bundle conservano i loro identificativi. |
| Lunedì successivo, regressione nella regola | Ripristiniamo un’immagine che contenga il vecchio codice e l’interprete corretto. Se questa combinazione manca nel registry, va prodotta e provata. | Possiamo selezionare il bundle precedente e tenere il runtime corretto. Se quella coppia è nuova, va comunque provata prima del ripristino. |

Il primo evento, da solo, giustifica poco un cambiamento di architettura. Il vantaggio emerge soprattutto negli altri due: la piattaforma può evolvere per più servizi e il team può scegliere quale versione applicativa abbinare a una correzione del runtime.

## Come funzionerebbe un rilascio

L’**immagine runtime** contiene sistema di base, interprete, server e dipendenze condivise. Il **bundle** contiene il codice dell’applicazione, le sue risorse e le dipendenze attribuite a quell’applicazione. La CI prepara il bundle prima del deploy. Possiamo distribuirlo nello stesso registry come artefatto OCI, il formato già usato per le immagini container.

Il manifest di rilascio registra **due digest**, ossia gli identificativi esatti del contenuto. La CI avvia quella coppia ed esegue almeno una prova funzionale. In produzione l’orchestratore crea una nuova istanza, monta il bundle in sola lettura e avvia il processo dal runtime. La coppia verificata passa da collaudo a produzione con gli stessi digest. Lo storico del manifest permette di ricostruire cosa era in esecuzione e ripristinare una coppia precedente. [Kubernetes: identificazione delle immagini](https://kubernetes.io/docs/concepts/containers/images/#image-names) · [Kubernetes: volumi da immagini OCI](https://kubernetes.io/docs/concepts/storage/volumes/#image)

## Cosa guadagniamo, cosa dobbiamo misurare

**Cicli di rilascio indipendenti.** Chi mantiene la piattaforma può preparare una patch del runtime una volta e proporla ai servizi interessati. Chi mantiene un’applicazione può pubblicare una correzione conoscendo il runtime esatto su cui verrà eseguita. Dal manifest e dallo storico dei deploy si può rispondere a due domande diverse: «quali servizi usano ancora il runtime vulnerabile?» e «quali hanno ricevuto la nuova regola?».

**Meno lavoro di confezionamento, in alcuni casi.** Il vantaggio potenziale è evitare di ripubblicare artefatti applicativi già pronti quando aggiorniamo soltanto la piattaforma. Restano necessari i test di compatibilità e il rollout di ogni servizio. Se la nostra pipeline attuale gestisce rapidamente le immagini derivate e rende già visibili le versioni della base, il beneficio incrementale può essere modesto.

**Banda e tempi richiedono un confronto equo.** Una singola immagine ben stratificata può già riusare i layer e trasferire soltanto quelli mancanti. Anche il bundle beneficia di questa proprietà. Nel nostro PoC locale, il secondo bundle ha riusato **5 layer su 8** e ha aggiunto **2,66 MB** di layer compressi su **22,01 MB** totali. Sul cluster abbiamo inoltre verificato un rollout nel quale è cambiato soltanto il riferimento al bundle e il digest del runtime è rimasto identico. Queste prove dimostrano che il meccanismo funziona. Per quantificare un risparmio servono gli stessi aggiornamenti su un’immagine unica ottimizzata, con misure di traffico e di tempo da entrambi i lati. [Docker: ottimizzare la cache di build](https://docs.docker.com/build/cache/optimize/)

## Il prezzo della separazione

| Costo o rischio | Conseguenza per il team |
| --- | --- |
| **Compatibilità** | Un bundle può richiedere un interprete più recente o un’estensione nativa assente. Dobbiamo definire quali dipendenze appartengono al runtime e provare la coppia esatta. Se ogni release richiede anche un nuovo runtime, l’immagine unica è più semplice. |
| **Sicurezza e tracciabilità** | Il bundle contiene codice che il runtime eseguirà. Scansione delle dipendenze, verifica della provenienza e controlli di ammissione devono coprire entrambi gli artefatti. Serve un responsabile per le patch del runtime e per la loro adozione nei servizi. |
| **Distribuzione e diagnosi** | Oggi basta un riferimento per avviare un’immagine completa. Con due artefatti, gli strumenti locali e il cluster devono sapere avviare la coppia. Un bundle mancante o un mount non supportato può bloccare la partenza del pod. Occorre poter leggere entrambi i digest quando si indaga un incidente. |
| **Rollback** | Bisogna conservare entrambi gli artefatti delle release supportate. Una coppia già provata rende il ripristino ripetibile. La reversibilità di eventuali migrazioni dati va gestita con entrambi gli approcci. |

## Decisione proposta

Applichiamo il modello ibrido dove **più servizi condividono davvero il runtime**, le modifiche applicative sono frequenti e c’è un team che mantiene la piattaforma. Preferiamo l’immagine unica dove codice e dipendenze native evolvono insieme, dove conta poter avviare il prodotto con un solo riferimento o dove il processo attuale costa già poco.

Per decidere se estenderlo, prendiamo un secondo servizio rappresentativo. Eseguiamo sui due modelli i tre eventi dell’esempio: modifica al codice, patch del runtime, ripristino del codice mantenendo la patch. Registriamo **tempo dal commit al servizio pronto, minuti di CI, byte effettivamente trasferiti a cache fredda e calda e interventi manuali per il ripristino**. Il criterio di adozione è concreto: il lavoro risparmiato nei rilasci ricorrenti deve ripagare la gestione di due artefatti, e chi è di turno deve riuscire a identificare e ripristinare una release con la stessa affidabilità di oggi.
