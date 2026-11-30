# Documentation map

For an application requirement, start with the [application authoring guide](../skills/gramlot-authoring/SKILL.md). It explains Source and Data, maps common tasks to native components, and includes checks for the implementation.

Gallery maintainers should use the [gallery lesson authoring guide](../skills/gramlot-gallery-authoring/SKILL.md).

## For application developers

[Manual home](public/index.md), [complete widget reference](public/345-widget-reference.md),
[visual tour and example index](public/355-examples-and-visual-tour.md),
[menus, frames and windows](public/350-menus-toolbars-and-windows.md), and
[components, collections and overrides](public/340-components-and-collections-guide.md).

Start with [Classes and server adapters](public/090-classes-and-hosts.md), then
[Writing pages](public/095-writing-pages.md),
[Data binding and controllers](public/097-data-binding.md),
[Calling the server](public/098-server-calls.md),
[Remote content and lazy Data](public/099-remote-content.md),
[Themes and CSS](public/096-themes-and-css.md), [Components](public/105-components.md)
and [Extending Gramlot](public/100-extensions.md). Adapter authors read
[Server protocol](public/101-server-protocol.md). These chapters describe the current
release, which the repository README states, and name what is not provided.
[Evaluate](public/020-evaluate.md), [Try](public/025-try.md) and
[Quality](public/030-quality.md) distinguish the core from the experimental PoC.

## Read one collection at a time

Each collection has paired human and compact LLM pages, generated from the same
contracts. Pick the collection needed for the task; do not load all guides at once.
Shared parameter rows retain distinct contracts and list the widgets they apply to.
The compact JSON rows group parameters only when their contracts are identical.
A missing default is not `None`; binding direction and child grammar are explicit.

| Task | Collection guide |
| --- | --- |
| Fields, choices, validation | [Inputs](public/410-inputs.md) |
| Commands and hierarchy | [Buttons and menus](public/415-buttons.md) |
| Forms, tabs, windows, tray | [Layout](public/420-layout.md) |
| Hierarchical Bags | [Tree](public/425-tree.md) |
| Code, HTML, Markdown | [Editors](public/430-editors.md) |
| Document compilation | [Typst](public/435-typst.md) |
| Files and attachments | [Uploads](public/440-uploads.md) |
| Rows, columns, search | [Grid](public/445-grid.md) |
| Conversation composition | [Chat](public/450-chat.md) |
| Reusable remote fragments | [Grouplets](public/455-grouplets.md) |

For agent authoring, use the corresponding `docs_llm` guide plus only the relevant
sections of Writing pages/Data binding. Load extension internals only when creating
a collection. Source owns structure/widget lifecycle; Data owns current values;
Logic contains behavior, never an application-state registry. Relative datapaths
make reusable blocks independent. Server endpoints own authorization/persistence.
The following repository/archive map is for framework maintenance, not required
context for writing a page.

## Repository map

[GC-140 · Agreed integrations and examples](internal/140-integrations-and-examples.md):
the integration repositories (`gramlot-py-server`, `gramlot-js-server`) and
`gramlot-examples`, the archived repositories they replace, and the boundary between
agreed examples and historical PoC material.

[GC-086 · Repository map](internal/086-repository-map.md) and
[GC-087 · JavaScript layer boundaries](internal/087-javascript-layer-boundaries.md)
are historical records of the 0.1.2 tree and the 0.2.0 plan.

## Current status

Read [GC-070](internal/070-work-status.md) for the current status and the record of
each release. These execution records are historical:
[GC-135 · Artifact handoff](internal/135-release-handoff.md) and
[GC-130 · Ecosystem release review](internal/130-release-ecosystem-review.md) (0.1.0
delivery), the [0.1.0 plan](internal/110-0-1-0-readiness.md#gc-110-020) and its
seven-profile verification, the [earlier delivery plan](internal/088-0-1-0-plan.md),
[GC-094](internal/094-design-consolidation-plan.md) and the
[0.2.0 qualification](internal/215-qualification-0-2-0.md).

## For contributors

The Gramlot PoC and older `docs/context` handoffs are evidence/laboratory material, not an operating list.

Start with the [internal operating guide](internal/085-operating-guide.md).
Keep the [work status](internal/070-work-status.md) current. Follow the
[constitution](00-constitution.md) and the [documentation policy](005-documentation-policy.md).
The remaining internal guides retain decisions and investigation evidence;
the class inventory is not an implementation plan. Internal guides remain excluded from the public manual. The selected compact
collection guides are published as Markdown for agents; other mirrors stay in the repository.

[Python/JavaScript Builder differences](internal/106-builder-python-js-differences.md): explicit exceptions, open gaps and corrected differences.

- [GC-145 · HTML/SVG examples, base theme and runner](internal/145-html-svg-examples.md) (historical; the examples live in gramlot-examples, constitution 11.56)
- [GC-150 · Base theme and HTML/SVG example guide](internal/150-example-guide.md) (historical, constitution 11.56)

## Maintain the public manual

The public site starts at `docs/public/index.md`. Keep `scripts/prepare_docs.py`'s
page/asset/LLM allowlists explicit; only the selected public collection mirrors
are published. Internal records and other mirrors remain excluded.
The widget reference comes from the ten packaged component grammars, including
inherited parameters. After updating those grammars, run:

```sh
python scripts/generate_widget_reference.py
python scripts/generate_widget_reference.py --check
python scripts/prepare_docs.py
python -m sphinx -W --keep-going -n -b html build/docs-source build/docs-site
python scripts/check_public_docs.py
```

Install the documentation requirements first. The freshness check runs in the
documentation CI. Keep human explanations, screenshots and example links aligned
with runtime behavior; generated signatures alone do not explain semantics.
The examples repository owns its playground exports and documentation build.

The [agent index](public/llm/index.md) documents the published Markdown collection
cards and `llms.txt` discovery endpoint.
