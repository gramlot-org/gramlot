"""Each scenario starts without imports performed by other tests."""

import subprocess
import sys
from textwrap import dedent


def run_fresh(program):
    subprocess.run([sys.executable, "-c", dedent(program)], check=True, timeout=30)


def test_plain_html_then_svg_formatting_and_language_selector():
    run_fresh("""
        import sys
        import gramlot
        from gramlot import GramlotBuilder

        assert 'gramlot.renderer' not in sys.modules
        plain = GramlotBuilder()
        plain.root.div("Hello")
        assert plain.render() == "<div>Hello</div>"
        assert isinstance(plain.renderer_html, gramlot.GramlotHtmlRenderer)
        for name in ('gramlot.page.chat', 'gramlot.page.chart', 'gramlot.page.ide_page',
                     'gramlot.page.frame_page', 'gramlot.page.index_page', 'gramlot.page.multi_frame_page',
                     'gramlot.page.options_pane', 'gramlot.page.settings_pane', 'gramlot.page.editor_options',
                     'gramlot.page.filesystem', 'gramlot.page._languages', 'gramlot.renderer.svg_renderer',
                     'genro_builders.contrib.svg', 'gramlot.intl', 'babel'):
            assert name not in sys.modules, name

        drawing = GramlotBuilder()
        drawing.root.svg().rect(width=10)
        assert '<rect width="10"' in drawing.render()
        assert 'gramlot.renderer.svg_renderer' in sys.modules
        assert 'babel' not in sys.modules
        renderer = plain.renderer_html
        assert renderer.format(1234.5, {"pattern": "#,##0.00", "locale": "it-IT"}) == "1.234,50"
        assert 'babel.numbers' in sys.modules
        assert 'gramlot.page._languages' not in sys.modules
        GramlotBuilder().root.languageSelector(languages="it,en")
        assert 'gramlot.page._languages' in sys.modules
    """)


def test_concurrent_public_imports_and_independent_renderers():
    run_fresh("""
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        import gramlot
        import gramlot.renderer

        packages = (gramlot, gramlot.page, gramlot.renderer)
        for package in packages:
            assert set(package.__all__) <= set(dir(package))
            assert not hasattr(package, 'missing_component')
        start = Barrier(4)
        def load(i):
            start.wait(timeout=10)
            exports = {}
            for package in packages:
                names = package.__all__
                for name in (names if i % 2 else reversed(names)):
                    exports[package, name] = getattr(package, name)
            renderer = gramlot.GramlotBuilder().renderer_html
            locale = 'it-IT' if i % 2 else 'en-US'
            result = renderer.format(1234.5, {'pattern': '#,##0.00', 'locale': locale})
            assert result == ('1.234,50' if i % 2 else '1,234.50')
            return exports, renderer.intl_formatters

        with ThreadPoolExecutor(4) as pool:
            results = list(pool.map(load, range(4)))
        assert len({id(cache) for _, cache in results}) == 4
        for exports, _ in results:
            for (package, name), obj in exports.items():
                assert obj is vars(package)[name]
        from gramlot import ChatPane, ChartPane, GramlotSvgRenderer
        from gramlot.page import IdePage
        assert ChatPane is gramlot.page.chat.ChatPane
        assert ChartPane is gramlot.page.chart.ChartPane
        assert IdePage is gramlot.page.ide_page.IdePage
        assert GramlotSvgRenderer is gramlot.renderer.GramlotSvgRenderer
    """)
