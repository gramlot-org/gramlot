"""Gramlot string renderers, by inheritance from Builder's HTML and SVG renderers."""

from typing import TYPE_CHECKING

from .._exports import deferred_exports as _deferred_exports

if TYPE_CHECKING:
    from .html_renderer import GramlotHtmlRenderer
    from .svg_renderer import GramlotSvgRenderer

__all__ = [
    "GramlotHtmlRenderer", "GramlotSvgRenderer",
]

__getattr__, __dir__ = _deferred_exports(globals(), {
    "GramlotHtmlRenderer": ".html_renderer",
    "GramlotSvgRenderer": ".svg_renderer",
})
