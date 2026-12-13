from pathlib import Path

from genro_tytx import from_tytx
from gramlot import IndexPage, Page as GramlotPage


FAMILIES = {
    "Documents": "new document open folder save archive attachment bookmark book print",
    "Editing": "edit copy cut paste duplicate delete undo redo confirm cancel",
    "Navigation": "applications home navigation panel-top panel-bottom panel-right panel-left first previous next last expand collapse detach pin",
    "Data and views": "database table tree chart columns layers list group filter search sort-ascending sort-descending",
    "Transfer and communication": "import export upload download link chat send",
    "Playback and scale": "play pause stop zoom-in zoom-out",
    "Workspace": "eye inspector settings palette refresh user lock unlock logout help info warning calendar clock code",
}


class Page(GramlotPage):
    title = "Icon catalogue"

    def main(self, root):
        # The page reads its start values from the file beside it.
        start = from_tytx(Path(__file__).with_name("catalogue_data.tytx").read_text())
        for node in start.nodes:
            root.dataSetter(node.label, node.value)
        frame = root.framePane(datapath="catalogue", height="100dvh")
        graphite = "gramlot-toolbar-graphite"

        content = frame.center.contentPane(overflow="auto", height="100%", padding="12px 16px")
        names = ["Responsive submenus", *FAMILIES]
        self.settings(content, names)
        content.p("Transfer (10) folds before Editing (20). In Documents, a divider separates "
                  "file actions, a fixed gap precedes Save, and an elastic space pushes Print to the end.")
        canvas = content.contentPane(style="^.zoom:zoom: {}%")
        preview = canvas.framePane(height="max(39rem, 65dvh)", icon_color="^.stroke", icon_opacity="^.opacity")
        for name in names:
            key = name.lower().replace(" ", "_")
            bar = preview.menu(presentation="bar", region=f"^.bars.{key}.position", aria_label=name,
                               lbl=f"^.bars.{key}.position:={{}} === 'center' ? '{name}' : ''",
                               labelPosition="^.labels", showTooltip="^.hover", icon_size="^.height:={} - 10",
                               padding="1px 4px", class_=graphite)
            if name == "Responsive submenus":
                self.responsive(bar)
            else:
                self.commands(bar, FAMILIES[name])

        status = frame.bottom.menu(presentation="bar", aria_label="Selected icon")
        zoom = status.menuline(caption="^.zoom:{}%", icon="search", tooltip="Zoom").menu()
        zoom.contentPane(padding="0.5rem 2.5rem 0.5rem 0.5rem").verticalSlider(
            lbl="Zoom (%)", value="^.zoom", min=50, max=150, step=1, thin=True, showValue=True, autofocus=True, live=True)
        status.menuline("-")
        status.menuline(group=True).span("^.selected", mask="Selected icon: {}", role="status")

    def settings(self, pane, names):
        form = pane.formlet(columns=3, max_width="60rem")
        choices = ",".join(f".bars.{name.lower().replace(' ', '_')}:{name}" for name in names)
        form.filteringSelect(lbl="Toolbar", value="^.editingBar", values=choices)
        position = form.contentPane(datapath="^.editingBar")
        position.filteringSelect(lbl="Position", value="^.position",
                                 values="center:Center,top:Top,bottom:Bottom,left:Left,right:Right")
        form.radioButtonText(lbl="Desktop height (px)", value="^.height",
                             values="24,28,32,36,40", cols=5)
        form.radioButtonText(lbl="Labels", value="^.labels", values="tooltip:Icons,below:Below", cols=2)
        form.checkbox(lbl="Show names on hover", value="^.hover")
        form.colorpicker(lbl="Icon stroke", value="^.stroke")
        form.horizontalSlider(lbl="Icon and label opacity", value="^.opacity", min=0, max=1, step=0.05, live=True)
        form.horizontalSlider(lbl="Problems badge", value="^.problems", min=0, max=99, step=1, live=True)

    def responsive(self, bar):
        for caption, icon, priority, keys in (
            ("Transfer", "export", 10, FAMILIES["Transfer and communication"]),
            ("Editing", "edit", 20, FAMILIES["Editing"]),
        ):
            popup = bar.menuline(caption=caption, icon=icon,
                                 expandInBar=priority).menu()
            self.commands(popup, keys)
        self.choice(bar, "open", "Open")
        self.choice(bar, "save", "Save")

    def commands(self, bar, names):
        for key in names.split():
            if names == FAMILIES["Documents"]:
                if key == "open":
                    bar.menuline("-")
                elif key == "save":
                    bar.spacer(size=16)
                elif key == "print":
                    bar.spacer(flex=1)
            if key == "warning":
                self.choice(bar, key, "Problems", icon_color="var(--gramlot-error)", badge="^.problems")
            elif key == "new":
                popup = bar.menuline(caption="New", icon=key).menu()
                self.choice(popup, "document", "New document")
                self.choice(popup, "folder", "New folder")
            elif key == "navigation":
                popup = bar.menuline(caption="Navigate", icon=key).menu()
                self.choice(popup, "first", "First page")
                self.choice(popup, "last", "Last page")
            else:
                self.choice(bar, key, key)

    def choice(self, menu, key, caption, **appearance):
        menu.menuline(caption=caption, icon=key, **appearance,
                      checked=f"^.selected:={{}} === '{key}'",
                      action=f"this.SET('.selected', '{key}')")
