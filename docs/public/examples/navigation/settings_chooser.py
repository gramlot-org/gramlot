"""Choose a settings section. The selected key also selects the panel."""
from genro_bag import Bag
from gramlot import Page as GramlotPage


class Page(GramlotPage):
    title = "Settings chooser"

    def main(self, root):
        pane = root.div(datapath="settings", max_width="36rem")
        pane.dataSetter(".sections", self.sections())
        pane.dataSetter(".section", "account")
        pane.navigationList(storepath=".sections", selectedPath="^.section", aria_label="Settings")
        panels = pane.stackContainer(selectedPage="^.section", height="8rem")
        account = panels.contentPane(pageName="account")
        account.textbox(value="^.name", lbl="Name")
        region = panels.contentPane(pageName="region")
        region.filteringSelect(value="^.units", lbl="Units", values="metric:Metric,imperial:Imperial")
        about = panels.contentPane(pageName="about")
        about.p("The settings of this example stay in the page.")

    def sections(self):
        sections = Bag()
        sections.set_item("account", None, title="Account", icon="user")
        sections.set_item("region", None, title="Region and units", icon="settings",
                          description="Units for distances and weights")
        sections.set_item("about", None, title="About")
        return sections
