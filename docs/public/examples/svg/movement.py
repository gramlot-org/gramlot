"""Move a group or its logical descendants without changing the drawing."""
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        panel = root.div(datapath="diagram")
        panel.dataSetter(".zoom", 100)
        panel.dataSetter(".step", 10)
        status = panel.div(display="flex", gap="1em", flex_wrap="wrap")
        status.div("^.selected", lbl="Selected", min_height="3em")
        status.div("^.hovered", lbl="Hover", min_height="3em")
        status.div("^.doubleClicked", lbl="Last double click", min_height="3em")
        view = panel.canvasSvg(gridStep="^.step", overflow="hidden", width="660px", height="330px",
                               style="resize:both;min-width:160px;min-height:120px;max-width:100%;"
                                     "border:1px solid var(--gramlot-border-control, ButtonBorder);box-sizing:border-box")
        svg = view.svg(movable=True, moveOffsets="^.offsets", zoom="^.zoom",
                       width=640, height=280, viewBox="0 0 640 280")
        svg.line(moveFrom="A", moveTo="B", x1=105, y1=80, x2=265, y2=80,
                 stroke="currentColor")
        svg.path(moveFrom="B", moveTo="C", d="M315 80 C420 80 420 180 525 180",
                 fill="none", stroke="currentColor")
        for key, parent, x, y in [("A", None, 80, 80), ("B", "A", 290, 80),
                                  ("C", "B", 550, 180)]:
            group = svg.g(movable=True, moveId=key, moveParent=parent,
                          transform=f"translate({x} {y})", connect_onclick="selectNode",
                          connect_onmouseenter="hoverNode", connect_onmouseleave="leaveNode",
                          connect_ondblclick="doubleClickNode")
            group.circle(r=25, fill="var(--gramlot-action, Highlight)")
            group.text(key, text_anchor="middle", y=5, fill="var(--gramlot-surface, HighlightText)")
