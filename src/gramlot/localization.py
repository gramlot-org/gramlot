"""Export the effective authoring grammar and controlled Builder observations.

Use the actual prepared page builder for custom collections. The CLI exports the
core grammar including declared collections. Never include these files in public assets.
"""

from gramlot import GramlotBuilder
from gramlot.collection import declared_collections
from gramlot.page.builder import _intl_parameters
from gramlot.server import GramlotServer


def signatures(builder):
    result = {}
    for name in sorted(set(builder._schema_tag_names.values())):
        info = builder._get_schema_info(name)
        component = (info.get("_meta") or {}).get("gramlot_component", {})
        fields = _intl_parameters(info)
        defaults = {}
        positional = []
        for param in (info.get("attributes") or {}).get("parameters", ()):
            key = param["name"]
            if param["kind"] in ("positional_only", "positional_or_keyword"):
                positional.append(key)
            if key in fields and isinstance(param.get("default"), str) and param["default"]:
                defaults[key] = param["default"]
        for key in ("_text", "aria-label"):
            if component.get(key, {}).get("qualification") == "intl_str":
                fields.add(key)
        for key, spec in component.get("parameters", {}).items():
            if spec.get("qualification") == "intl_str":
                fields.add(key)
                if isinstance(spec.get("default"), str) and spec["default"]:
                    defaults[key] = spec["default"]
        children = sorted(k for k, spec in component.get("childParameters", {}).items()
                          if spec.get("qualification") == "intl_str")
        result[name.lower()] = dict(fields=sorted(fields), children=children,
                                    positional=positional or ["_text"], defaults=defaults)
    for prefix in builder.dialect_prefixes:
        for name in builder._schema_tag_names:
            try:
                tag = builder.schema_tag(prefix + name)
                actual = builder._authored_tag(tag)
            except ValueError:
                continue
            result[tag.lower()] = result[actual.lower()]
    # Composite methods forward qualified display arguments to the frame or its child.
    for method, child, prefix in (("framegrid", "grid", "grid_"),
                                  ("htmleditor", "htmleditorcanvas", "canvas_"),
                                  ("markdowneditor", "markdowneditorcanvas", "canvas_")):
        if child not in result or "framepane" not in result:
            continue
        frame = result["framepane"]
        fields = set(frame["fields"]) | set(result[child]["fields"])
        fields.update("frame_" + key for key in frame["fields"])
        fields.update(prefix + key for key in result[child]["fields"])
        result[method] = dict(fields=sorted(fields), children=frame["children"],
                              positional=[], defaults={})
    if "framegrid" in result:
        result["framegrid"]["members"] = {"grid": "grid"}
    # A remote declaration names a method and parameters on the existing node.
    result["remote"] = dict(fields=[], children=[], positional=[], defaults={}, returns_parent=True)
    for method in ("set_attr", "setattr"):
        result[method] = dict(fields=[], children=[], positional=[], defaults={})
    if {"dialog", "framepane", "div"} <= result.keys():
        labels = {prefix + "_" + field for prefix in ("dialog", "palette")
                  for field in result["dialog"]["fields"]}
        result["linkedform"] = dict(fields=sorted(labels), children=result["framepane"]["children"],
                                    positional=[], defaults={}, members={"record": "div"})
    if "svg" in result:
        from genro_builders.contrib.svg import SvgBuilder
        svg = SvgBuilder()
        tags = {}
        for tag in sorted(set(svg._schema_tag_names.values())):
            info = svg._get_schema_info(tag)
            name = "svg." + tag.lower()
            tags[tag.lower()] = name
            result[name] = dict(fields=sorted(_intl_parameters(info)), children=[],
                                positional=[], defaults={})
        for owner in ["svg", *tags.values()]:
            result[owner]["methods"] = tags
    return result


def observations(builder, scenario):
    """Call only from a controlled test fixture, never from a live session."""
    return {"scenario": scenario, "messages": sorted(builder._intl_strings)}


def standard_signatures():
    server = GramlotServer(collections=declared_collections())
    page = server._page_builder(GramlotBuilder, server.collections)
    return signatures(page)


def build(root, *, declarations=(), references=(), schema=None, argv=None, lessons=False):
    """Run the package build from the developer environment."""
    import argparse
    import os
    from genro_localization.build import configuration, synchronize
    from genro_localization.translate import PROVIDERS, workstation

    parser = argparse.ArgumentParser()
    if root is None:
        parser.add_argument("root")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true")
    modes.add_argument("--authorize", action="store_true")
    modes.add_argument("--revoke", action="store_true")
    parser.add_argument("--provider", choices=PROVIDERS)
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args(argv)
    if root is None:
        root = args.root
    check = bool(args.check or os.getenv("CI") or os.getenv("GITHUB_ACTIONS"))
    if check and (args.authorize or args.revoke):
        parser.error("read-only builds cannot change workstation settings")
    source, targets = configuration(root)
    translator = None
    if not check:
        translator = workstation(root, [source, *targets], authorize=args.authorize,
                                 provider=args.provider, limit=args.limit, revoke=args.revoke)
        if args.revoke:
            return 0
    return synchronize(root, standard_signatures() if schema is None else schema,
                       declarations=declarations, references=references,
                       translator=translator, check=check, lessons=lessons)


if __name__ == "__main__":
    raise SystemExit(build(None))
