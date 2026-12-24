# PORT-0031 · Form stores

Local review on core 87600e2b. Acceptance pending. Giovanni confirmed
“manterrei i nomi del legacy” and requested memory and filesystem stores
with formdocumentstore.py as the first pilot on 2026-12-22.

## Shift actions

The document pilot verifies Shift-click on First, Previous, Next and Last
and Save & New on insertion. Invalid edits and failed writes retain the
draft. This deliberately differs from the legacy discard on invalid Shift
navigation. Owner confirmation on 2026-12-22: “sì procedi con Shift su tutti
i pulsanti di navigazione e proviamolo sulla formdocumentstore”.

## Evidence and scope

GenroPy 6fa90fcf52, genro_frm.js, formhandler.py and
projects/gnrcore/packages/test/webpages/gnrwdg/formdocumentstore.py,
test_3_document_collection_form. The four testdata/docstore XML originals
are read-only evidence. Use temporary copies for writes.

The Python and JS builders use formStore, linkedForm and fsStore. Item
memory edits a Bag at locationpath. Collection memory uses a Grid of Bag
values. Collection document uses attribute rows keyed by relative filename.
The existing EditingSession owns drafts, validation and the baseline.
Only the host performs filesystem operations. Under constitution §§13–14
there is one XML record path, no adapter import in core, and no Bag or
Builder dependency edits. Wizard is outside this pilot.

Use `pane.frameForm(frameCode="customer", datapath=".customer", store="memory")`
for a standalone record. The working Bag is `.record` and the memory
location defaults to `.data` inside the frame. Use `store_locationpath`
to choose the backing Bag. A child scope such as
`form.record.div(form=True, datapath=".address")` edits a sub-Bag directly.
The parent validates its children before saving and reports their field errors.
Restoring the parent resets the children. A missing child Bag starts empty.

For an embedded detail panel pass `formRoot=panel` and
`loadEvent="onSelected"` to `grid.linkedForm`. Use a selectable Grid.
The optional `locker` toolbar slot toggles the editing lock. Unlocking
cannot override record protection. The lock controls user interaction and
store commands. The server still enforces permissions.

Giovanni approved the Form scope with “ok per le cose da 0.6.4”.
PORT-0031 now includes standalone memory frameForm, sub-Bag Forms with
shared change reporting, nested errors and asynchronous validation, linkedForm
in a panel, validate_gridnodup and a locker respecting record protection.
The focused core run passed 224 JS and 30 Python tests. Chromium and WebKit
on local HTTPS verified a nested field error, locking, saving in memory,
panel selection and the XML dialog regression. The async test exposed a
duplicate child registration when creating a missing sub-Bag. Publishing
the session before writing Data fixed it. Release acceptance remains open.

## Standard record store

Giovanni approved a minimal standard record save, then “e anche delete record
e delete selection” (GC-000 §11.168). The record handler and authorized
page helpers passed 51 JS and 51 Python focused checks. An isolated JSDOM
frameForm sent typed Bags through TYTX to Python, Kajenn DB and SQLAlchemy
on SQLite. Insert, update, reload and delete passed. A separate probe
verified rejection and rollback for a missing selection member. The local
Kajenn DB candidate passed 33 page and async checks, including standard
writes with Asqueel 0.11.1, SQLAlchemy and Django. The separate Asqueel
#144 candidate passed 61 checks with SQLite, and its Kajenn async view
passed 14 focused checks. PostgreSQL, integration and release acceptance
remain open. The record handler does not send clusters.

For a single database row use
`pane.frameForm(frameCode="notes", datapath=".notes", store="record", table="note", store_startKey=0)`.
Omit `store_startKey` for an insert. The server returns the saved key,
including zero. A linked record Form reloads the Grid via `.reload`.
`deleteSelection(labels)` on its collection store maps selected Grid row
labels to explicit keys. Call it only after confirming the selection.
A missing key aborts the transaction.

An application subclass of `DbPage` must explicitly declare and authorize
the endpoints it offers. The base helpers are not remotely callable.
A page checks the operation, table, row access and allowed fields on each
request, including **every** key of a selection. Use the existing endpoint
authorization rules and declare the corresponding `base.save_record`,
`base.delete_record` and `base.delete_selection` requirements on that page.
Use one dedicated request per write. A standard save has no version check.

| Application endpoint | Helper after authorization | Result |
|---|---|---|
| `getRecord` | `_getRecord(table=table, pkey=pkey, columns=["name"])` | Bag of editable fields chosen by the server |
| `saveRecord` | `_saveRecord(table=table, pkey=pkey, data=data)` | `{pkey: saved_key}` |
| `deleteRecord` | `_deleteRecord(table=table, pkey=pkey)` | `{deleted: 1}` |
| `deleteSelection` | `_deleteSelection(table=table, pkeys=pkeys)` | `{deleted: count}` |

Keep keys separate from fields. A flat Bag is the only record payload.
The base operations cover one row or deletion by explicit keys. Related
records and optimistic merge belong to Asqueel #144.

## Verification and destination review

Run js/tests/form-stores.test.js with GRAMLOT_TEST_PYTHON pointing at a
prepared Python environment for this checkout. The tests cover memory,
document RPC failures, protected records, late replies and Python Source
rendered in JSDOM. A separate local TYTX bridge to the Python adapter
exercised double click, edit, save, refresh, navigation, discard, create,
reopen and delete with doc1.xml, snow.xml and test.xml in a temporary folder.
The adapter used released core 0.6.3. Chromium and WebKit exercised the Python page with the direct TYTX bridge
and disposable XML files. Click the lamp after editing, inspect the change,
cancel the exit, save on exit, reopen and discard another edit. Chromium
also retained the form after cancelling a native navigation warning and
allowed navigation after discard. A subsequent HTTPS run used Uvicorn 0.58.0 with the candidate runtime,
real page RPCs and the isolated Python adapter. The host resolves the
document filename method in the document_path group. Chromium and WebKit
passed navigation, creation, deletion, saving, reloading from disk, retaining
selection after save, cancelling and discarding. Test files matched the three
originals after cleanup.

The multiline date in tyrion.xml decodes as a pair under the legacy reader.
Grid rejects this non-scalar field, preventing display of the full folder.
These originals are preserved in original-xml, outside the live docstore.

Giovanni requested fresh records (“rifalli nuovi”). The local pilot uses
TK-001 through TK-004 with one ISO date per record. Chromium and WebKit
opened all four and verified date edits, Grid refresh, save and reopen on
TK-004 over HTTPS. The original XML files remain historical evidence.
This does not certify arbitrary legacy input.

## RPC collection · 2026-12-22

Giovanni approved the linked Form method names in GC-225 (“sì procedi con questa sintassi”).
The grid owns the summary Bag and uses the existing reload binding. The Form loads a
separate detail Bag by key. Only confirmed writes refresh the list. The isolated pilot
used row labels, previewed changes and checked provider confirmation before returning
success. No provider credentials or application logic belong in core.

## Contextual slots · 2026-12-23

Owner requested legacy names and composites. GenroPy 452ebdd3d6,
`resources/common/gnrcomponents/formhandler.py` (formButton) and
`gnrjs/gnr_d11/js/genro_frm.js` (publish, subscribe) route commands by Form ID.
Gramlot uses the existing nearest Form store and Page slots. Keep dismiss
explicit to avoid a second close button in dialogs. A nested grid test
caught a false match on a descendant record. Only the frame's direct
formStore mount qualifies. The lock test checks two independent Forms.
The legacy duplicate, archive, logical deletion, selector, title and
vertical navigation variants have no corresponding standard slot yet.
