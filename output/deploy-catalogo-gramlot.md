# Come pubblichiamo il catalogo Gramlot

Il catalogo ha un indirizzo stabile. Quando una modifica a un widget arriva su `develop` di Gramlot, GitHub Actions prepara un nuovo **bundle del catalogo**, lo prova in un browser e lo pubblica. Il cluster avvia un nuovo pod che usa quel bundle con la stessa immagine Python/Kajenn. Questo permette di mostrare i widget di sviluppo senza aspettare una release di Gramlot o una pubblicazione delle gallery. [Apri il catalogo](https://catalog.tools.gramlot.org/)

## Cosa contiene il bundle

Abbiamo separato tre elementi che cambiano con frequenze diverse. Usiamo il formato **OCI**, lo stesso delle immagini container, anche per distribuire pacchetti di soli file.

| Elemento | Contenuto | Quando cambia |
| --- | --- | --- |
| **Runtime** | Python 3.13, Kajenn e l’adattatore `gramlot-py-server`. All’avvio esegue `python /bundle/app/server.py` e importa Gramlot da `/bundle/python`. | Quando aggiorniamo la piattaforma. Selezioniamo il nuovo digest sia nella ricetta di test sia nel Deployment. Il digest identifica il contenuto esatto dell’immagine. |
| **Ricetta** | Nel repository privato `gramlot-apps`, `tools/catalog/bundle.toml` elenca i file dell’applicazione: `server.py` e `pages/index.py`. La pagina crea il widget `gramlotCatalog`. Gli script della ricetta costruiscono e verificano il bundle. | Quando cambiano la pagina, il server del tool o il modo di confezionarlo. La CI recupera da GHCR la versione della ricetta selezionata tramite digest. |
| **Bundle del catalogo** | Il pacchetto Python di Gramlot già estratto, le risorse JavaScript compilate, i file dell’applicazione e un `manifest.json` con il commit sorgente e l’hash SHA-256 del pacchetto Python. | A ogni push su `develop` parte una build. Il nuovo bundle viene pubblicato dopo il superamento dei controlli. |

Il catalogo è il primo tool del repository comune. La ricetta esplicita quali file gli appartengono, così altri tool e demo possono avere un proprio bundle e un ciclo di pubblicazione indipendente. [Ricetta del catalogo](https://github.com/gramlot-org/gramlot-apps/blob/5eb4a38aff791d6a8ab3eae8cc548d5ae986d7c5/tools/catalog/bundle.toml) · [Definizione del runtime](https://github.com/gramlot-org/gramlot-apps/blob/5eb4a38aff791d6a8ab3eae8cc548d5ae986d7c5/Runtime.Dockerfile)

## Dal push al sito pubblico

1. **GitHub Actions prende il commit appena ricevuto.** Il workflow `Publish catalog bundle` si attiva su `gramlot/develop`. Recupera dal GitHub Container Registry (GHCR) la ricetta e il runtime scelti per la build. [Workflow di pubblicazione](https://github.com/gramlot-org/gramlot/blob/9c00c4c234a5c5b482014f95b3832d305089bdc2/.github/workflows/catalog-bundle.yml)
2. **npm, uv e Docker Buildx costruiscono il bundle.** npm compila le risorse browser. `uv build --wheel` produce il pacchetto Python dallo stesso commit. Lo script di packaging estrae la wheel, aggiunge pagina e manifest e usa Buildx per creare un’immagine OCI di soli dati, partendo da `FROM scratch`. Le librerie browser più pesanti sono in layer distinti per collezione, così il registry può riutilizzare i layer identici. [Script di build](https://github.com/gramlot-org/gramlot-apps/blob/5eb4a38aff791d6a8ab3eae8cc548d5ae986d7c5/scripts/build-catalog) · [Composizione dei layer](https://github.com/gramlot-org/gramlot-apps/blob/5eb4a38aff791d6a8ab3eae8cc548d5ae986d7c5/scripts/package_catalog.py)
3. **La CI prova ciò che verrà montato sul cluster.** Docker avvia il runtime fissato e monta il bundle candidato in sola lettura su `/bundle`. Il job controlla gli hash dei file montati ed esegue `pip check`. Playwright apre il catalogo in Chromium, cerca il widget `button`, lo seleziona e verifica l’assenza di errori JavaScript della pagina. Un errore interrompe il job prima della pubblicazione. [Prova browser](https://github.com/gramlot-org/gramlot-apps/blob/5eb4a38aff791d6a8ab3eae8cc548d5ae986d7c5/scripts/check_catalog.cjs)
4. **GHCR pubblica, Flux seleziona.** Il tag del bundle ha forma `develop-<numero del run>-<12 caratteri del commit>`. Flux osserva il registry, seleziona il numero di run più alto fra i tag conformi e scrive il nuovo riferimento nel repository infrastrutturale `gpkube`. Questa è la parte **GitOps**: Git conserva la versione desiderata e il cluster si allinea al manifest. Sia la scansione del registry sia l’automazione di aggiornamento sono configurate a intervalli di cinque minuti. [Policy e automazione Flux](https://hub.genro.com/itcrowd/gpkube/src/commit/3eb947914cea506d2aa3e11162dee58a9eb014e2/apps/gramlot-catalog/image-automation.yaml)
5. **Kubernetes sostituisce il pod.** Il Deployment monta il bundle come *image volume* in sola lettura. Il cambio di riferimento avvia un rolling update. Il vecchio pod continua a servire mentre il nuovo raggiunge la readiness sulla porta 8790. Traefik inoltra le richieste HTTPS al Service del catalogo e cert-manager gestisce il certificato tramite Let’s Encrypt. [Deployment e Service](https://hub.genro.com/itcrowd/gpkube/src/commit/3eb947914cea506d2aa3e11162dee58a9eb014e2/apps/gramlot-catalog/catalog.yaml) · [Ingress pubblico](https://hub.genro.com/itcrowd/gpkube/src/commit/3eb947914cea506d2aa3e11162dee58a9eb014e2/apps/gramlot-catalog/ingress.yaml)

## Cosa abbiamo verificato

Per il merge della PR 253 abbiamo confrontato il Deployment prima e dopo il rollout e letto il manifest dall’interno del pod in servizio. [PR 253](https://github.com/gramlot-org/gramlot/pull/253) · [Esecuzione del workflow](https://github.com/gramlot-org/gramlot/actions/runs/48559670882)

| Sul cluster | Prima | Dopo il merge |
| --- | --- | --- |
| Tag del bundle | `develop-2-eb7b50644437` | `develop-3-9c00c4c234a5` |
| Commit nel manifest (prime 12 cifre) | `eb7b50644437` | `9c00c4c234a5` |
| Digest del runtime (abbreviato) | `sha256:99a50e018173…` | `sha256:99a50e018173…` |

Il confronto completo delle due specifiche ha trovato una sola differenza: il riferimento all’immagine del volume `bundle`. Il pod è stato sostituito, l’hash della wheel è cambiato e il digest completo del runtime è rimasto identico.

Abbiamo misurato separatamente il riuso dei layer nel **PoC locale**. Al secondo aggiornamento, 5 layer su 8 erano già presenti. I layer nuovi pesavano **2,66 MB su 22,01 MB** complessivi di layer compressi. La misura riguarda il contenuto OCI dei due bundle locali. Il traffico effettivo del cluster pubblico non è stato misurato. [Misura del PoC](https://github.com/gramlot-org/gramlot-apps/blob/5eb4a38aff791d6a8ab3eae8cc548d5ae986d7c5/README.md#local-rollout-verified-on-2026-12-10)

## Come sapere quale versione è online

Con `kubectl` configurato per il cluster e accesso al namespace `gramlot-catalog`, questi comandi di sola lettura permettono di aspettare la fine del rollout, vedere le due immagini selezionate e leggere il commit effettivamente montato.

```sh
kubectl -n gramlot-catalog rollout status deployment/catalog
kubectl -n gramlot-catalog get deployment catalog \
  -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}{.spec.template.spec.volumes[?(@.name=="bundle")].image.reference}{"\n"}'
kubectl -n gramlot-catalog exec deployment/catalog -- cat /bundle/manifest.json
```

Il campo da confrontare con il commit atteso è `gramlot_commit`. Se il sito sembra ancora alla versione precedente, controlla prima che il workflow di quel push abbia pubblicato il tag, poi che il Deployment lo abbia selezionato. Quando il manifest del pod riporta già il commit atteso, riapri il catalogo in una pagina nuova per verificare anche la versione caricata dal browser.
