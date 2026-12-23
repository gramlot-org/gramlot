"""Portable selection grammar and the activated callback's HTML boundary."""
import json
from pathlib import Path
import unittest

from gramlot import GramlotBuilder

LAYOUT = json.loads((Path(__file__).parents[1] / "src/gramlot/collections/layout.json").read_text())


class SelectedContainersTests(unittest.TestCase):
    def test_case_insensitive_builders_accept_both_selection_bindings_and_strip_close_code(self):
        for name in ("TABCONTAINER", "stackContainer"):
            with self.subTest(name=name):
                builder = GramlotBuilder(collections=[LAYOUT])
                container = getattr(builder.root, name)(selectedPage="^page", selected="^index")
                container.CONTENTPANE(pageName="one", title="One", closable=True, onClose="return false").p("Content")
                result = builder.render()
                self.assertIn("Content", result)
                self.assertNotIn("onClose", result)
                self.assertNotIn("return false", result)

    def test_on_close_outside_a_selection_panel_is_rejected(self):
        builder = GramlotBuilder()
        builder.root.div(onClose="return true")
        with self.assertRaisesRegex(ValueError, "only supported on a tab/stack panel"):
            builder.render()

    def test_tab_presentation_enum_grammar_and_reactive_panel_metadata(self):
        builder = GramlotBuilder(collections=[LAYOUT])
        tab = builder.root.tabContainer(tabMode="^mode", tabPosition="^position")
        tab.contentPane(title="Messages", icon="✉", badge="^unread", badge_color="crimson")
        spec = LAYOUT["elements"]["tabContainer"]["_meta"]["gramlot_component"]["parameters"]
        self.assertEqual(spec["tabMode"]["enum"], ["tabs", "underline", "tabBar"])
        self.assertEqual(spec["tabPosition"]["enum"], ["top", "bottom", "left", "right"])
        self.assertIn("Messages", builder.render())

    def test_tab_child_caption_color_and_tab_align_grammar(self):
        builder = GramlotBuilder(collections=[LAYOUT])
        tab = builder.root.tabContainer()
        tab.contentPane(title="Python").p("Python")
        tab.contentPane(title="Logic", tab_align="end", caption_color="var(--gramlot-success)").p("Logic")
        children = LAYOUT["elements"]["tabContainer"]["_meta"]["gramlot_component"]["childParameters"]
        self.assertEqual(children["caption_color"], {"dtype": "T", "nullable": True, "binding": "read"})
        self.assertEqual(children["tab_align"], {"dtype": "T", "default": "start", "binding": "read", "enum": ["start", "end"]})
        stack = LAYOUT["elements"]["stackContainer"]["_meta"]["gramlot_component"]["childParameters"]
        self.assertNotIn("tab_align", stack)
        self.assertIn("Logic", builder.render())

    def test_wizard_callbacks_stay_out_of_html(self):
        builder = GramlotBuilder(collections=[LAYOUT])
        stack = builder.root.stackContainer(variant="wizard", form=True, datapath="record",
                                            onFinish="createApp", onCancel="cancel", finishLabel="Create")
        stack.contentPane(pageName="template", title="Template", datapath=".template").p("Choose")
        html = builder.render()
        self.assertIn("Choose", html)
        self.assertNotIn("createApp", html)
        self.assertNotIn("onCancel", html)
        for name in ("onFinish", "onCancel"):
            builder = GramlotBuilder()
            builder.root.div(**{name: "createApp"})
            with self.assertRaisesRegex(ValueError, "wizard Stack"):
                builder.render()

    def test_stack_buttons_reference_and_contextual_slots(self):
        from gramlot import Page
        builder = GramlotBuilder(page=Page(), collections=[LAYOUT])
        frame = builder.root.framePane()
        frame.top.menu(presentation="bar", slots="stackButtons")
        stack = frame.center.stackContainer(nodeId="chapters")
        pane = stack.contentPane(title="Notes", pageName="notes", stackbutton_color="red",
                                 iconTitle="settings", closable=True, onClose='return "Close?"')
        pane.menu(presentation="bar", slots="parentStackButtons")
        frame.bottom.menu(presentation="bar", slots="stackButtons", stackButtons_stackNode=stack)
        frame.bottom.stackButtons(stackNodeId="chapters")
        wire = builder.to_tytx()
        self.assertIn("stackButtons", wire)
        self.assertIn("$gramlotRef", wire)
        self.assertNotIn("Close?", builder.render())
        with self.assertRaisesRegex(ValueError, "ancestor stackContainer"):
            frame.bottom.menu(presentation="bar", slots="parentStackButtons")
