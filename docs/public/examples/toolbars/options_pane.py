"""Open Settings, edit a draft and visit Connections → Proxy."""
from genro_bag import Bag
from gramlot import IndexPage, OptionsPane


class Page(IndexPage):
    title = "Workspace preferences"
    navigation = Bag()

    def command_bar(self, frame):
        frame.set_attr({"style": "--gramlot-comp-settings-width: 44rem"})
        frame.dataSetter(".details", False, datapath=self.datapath)
        frame.top.menu(presentation="bar", slots="*,settings,details", datapath=self.datapath,
                       labelPosition="tooltip", aria_label="Workspace")

    def slot_settings(self, bar):
        bar.menuline(caption="Settings", icon="settings", checked="^.settingsOpen",
                     action="gramlot_index.indexToggleSettings")

    def slot_details(self, bar):
        bar.menuline(caption="Details", icon="panel-right", checked="^.details",
                     action="this.SET('.details', !this.GET('.details'))")

    def right(self, pane):
        pane.set_attr(dict(width="12rem", hidden="^.details:=!{}"))
        pane.p("Open Settings to edit the display name.")
        pane.div("^.displayName", lbl="Display name")

    def settings(self, pane):
        options = OptionsPane(pane, datapath=self.datapath, title="Settings")
        self.editors(options)
        super().settings(options.section("appearance", "Appearance"))

    @staticmethod
    def editors(options):
        general = options.section("general", "General")
        general.formlet(columns=1).textbox(lbl="Display name", value="^.displayName", live=True)
        connections = options.section("connections", "Connections")
        connections.formlet(columns=1).textbox(lbl="Server", value="^.server")
        proxy = options.section("connections.proxy", "Proxy")
        proxy.formlet(columns=1).textbox(lbl="Proxy host", value="^.proxy")
        llm = options.section("llm", "LLM")
        llm.formlet(columns=1).textbox(lbl="Model", value="^.model")
        repository = options.section("repository", "Repository")
        repository.formlet(columns=1).textbox(lbl="Default branch", value="^.branch")
