"""Show one Bag as a dense table or as a list, with ordinary and templated columns."""
from genro_bag import Bag
from gramlot import Page as BasePage

AVATAR = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E"
          "%3Crect width='32' height='32' fill='{color}'/%3E%3Ccircle cx='16' cy='12' r='6' fill='white'/%3E"
          "%3Cpath d='M5 32a11 11 0 0 1 22 0' fill='white'/%3E%3C/svg%3E")

PEOPLE = (
    ("p1", "Ada Lindqvist", "@ada", "Research", "Active", "%23336699"),
    ("p2", "Bruno Costa", "@bruno", "Operations", "Invited", None),
    ("p3", "Maximiliana Featherstonehaugh-Montgomery", "@maximiliana.featherstonehaugh", "Research", "Active", "%23996633"),
    ("p4", "Chen Wei", "@chen", "Design", "Suspended", None),
)

ELLIPSIS = dict(overflow="hidden", text_overflow="ellipsis", white_space="nowrap")


class Page(BasePage):
    def main(self, root):
        rows = Bag()
        for key, name, handle, workspace, status, color in PEOPLE:
            avatar = AVATAR.format(color=color) if color else None
            rows.set_item(key, Bag(dict(name=name, handle=handle, workspace=workspace, status=status, avatar=avatar)))
        pane = root.div(datapath="directory", nodeId="directory")
        pane.dataSetter(".rows", rows)
        pane.checkbox(value="^.list", default=True, label="List presentation", mode="switch")

        # No variant is the dense table.
        frame = pane.frameGrid(storepath=".rows", rowMode="values", height="320px",
                               variant="^.list:={} ? 'list' : null", searchOn=True)
        columns = frame.grid.struct()

        # The column sorts, filters and exports `name`. The template also reads two fields without a column.
        person = columns.column("name", name="Person", width="16rem")
        line = person.cellTemplate(fields="handle,avatar").div(display="flex", align_items="center", gap="8px")
        line.img(src="^.avatar", alt="", hidden="^.avatar:=!{}", width="32px", height="32px",
                 border_radius="50%", flex="none")
        text = line.div(min_width="0")
        text.div("^.name", title="^.name", font_weight="600", **ELLIPSIS)
        text.div("^.handle", color="var(--gramlot-text-secondary)", **ELLIPSIS)

        # Ordinary columns stay text in both presentations.
        columns.column("workspace", name="Workspace", width="9rem")
        columns.column("status", name="Status", width="7rem")

        # The accessible name of each action contains the name of its person.
        action = columns.column("open", field_getter="name", name="Action", width="7rem")
        action.cellTemplate().button("Open", aria_label="^.name:Open {}",
                                     action="this.SET('#directory.opened', this.GET('.name'))")

        pane.div("^.opened", lbl="Opened", aria_live="polite")
