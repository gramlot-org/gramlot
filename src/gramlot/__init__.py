"""Describe application interfaces in Python; let a JavaScript runtime handle interaction in the browser."""

from typing import TYPE_CHECKING

from ._exports import deferred_exports as _deferred_exports
from .collection import GramlotCollection
from .page import GramlotBuilder, Page, endpoint, source, upload
from .page.page_store import PageStore
from .object_extract import object_extract

if TYPE_CHECKING:
    from .renderer import GramlotHtmlRenderer, GramlotSvgRenderer
    from .page.frame_page import FramePage
    from .page.index_page import IndexPage
    from .page.multi_frame_page import AppSwitcher, MultiFramePage
    from .page.options_pane import OptionsPane
    from .page.settings_pane import SettingsPane
    from .page.chat import ChatPane, ChatPageStore
    from .page.chart import ChartPane

__all__ = [
    "GramlotCollection", "GramlotBuilder", "GramlotHtmlRenderer", "GramlotSvgRenderer", "Page",
    "PageStore", "FramePage", "IndexPage", "MultiFramePage", "AppSwitcher", "endpoint",
    "source", "upload", "OptionsPane", "SettingsPane", "ChatPane",
    "ChatPageStore", "ChartPane", "object_extract",
]

__getattr__, __dir__ = _deferred_exports(globals(), {
    "GramlotHtmlRenderer": ".renderer",
    "GramlotSvgRenderer": ".renderer",
    "FramePage": ".page.frame_page",
    "IndexPage": ".page.index_page",
    "AppSwitcher": ".page.multi_frame_page",
    "MultiFramePage": ".page.multi_frame_page",
    "OptionsPane": ".page.options_pane",
    "SettingsPane": ".page.settings_pane",
    "ChatPane": ".page.chat",
    "ChatPageStore": ".page.chat",
    "ChartPane": ".page.chart",
})
