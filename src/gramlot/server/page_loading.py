"""The static CSS of a page held during its start (issue #126), the same text as the JavaScript server.

The JavaScript counterparts are ``js/src/page-loading.js`` (``pageLoadingStyle``) and the generated
``js/src/server/theme-backgrounds.js`` (``themeBackgroundStyles``). The JS build writes both texts in
``page_loading_styles.json``; do not edit that file.
"""
import json
from importlib.resources import files

_STYLES = json.loads(files("gramlot.server").joinpath("page_loading_styles.json").read_text(encoding="utf-8"))

# Static trusted CSS of a held page: a host with a strict ``style-src`` adds its hash.
LOADING_THEME_SCRIPT = _STYLES["loadingThemeScript"]
PAGE_LOADING_STYLE = _STYLES["pageLoadingStyle"]
# The CSS of the theme mode and the theme background of a held page, for each core theme that declares them.
THEME_BACKGROUND_STYLES = _STYLES["themeBackgroundStyles"]
