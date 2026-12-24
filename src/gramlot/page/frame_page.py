"""A reusable five-region page, composed entirely through Source hooks."""
from .base import Page

WIDGET_TEXTS = {
    "widget": "Widgets",
    "position": "Label position",
    "top": "Top left",
    "positions": "TL:Top left,TC:Top center,TR:Top right,L:Left,R:Right,BL:Bottom left,BC:Bottom center,BR:Bottom right",
    "color": "Label color",
    "background": "Box background",
    "border": "Border",
    "shadow": "Shadow",
    "radius": "Rounded",
    "variant": "Variant",
    "reset": "Reset widgets",
    "colors": "theme:Theme default,ink:On surface,muted:Secondary text,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
    "backgrounds": "theme:Theme default,none:Transparent,surface:Surface,low:Low surface,high:High surface,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
    "borders": "theme:Theme default,none:None,subtle:Subtle,outline:Outline,primary:Primary,strong:Strong,custom:Custom"
}


def density_slider(pane, *, label, field_id=None, value="^.density"):
    """Edit a page's density on a signed scale. A double click restores the central step."""
    group = pane.div(lbl=label, class_="gramlot-density")
    group.horizontalSlider(id=field_id, lbl=label, box_l_display="none", box_gap=0, width="100%",
                           value=value, min=-4, max=4, step=1, live=True,
                           connect_ondblclick='gramlot_index.indexResetSlider')
    scale = group.div(class_="gramlot-density-scale", aria_hidden="true")
    for step in range(-4, 5):
        caption = f"−{-step}" if step < 0 else f"+{step}" if step > 0 else "0"
        scale.span(caption, data_step=step)
    scale.dataController(func="gramlot_index.indexDensityScale", density=value, _init=True)


class FramePage(Page):
    """Override region hooks to configure and populate their contentPane."""

    style_themes = None
    shell_id = "frame"
    datapath = None
    settings_id = None

    def settings(self, options):
        """Add application sections to the SettingsPane supplied by the shell."""

    def _common_settings(self, options):
        """Frame subclasses contribute their own standard controls."""

    def _appearance_settings(self, section):
        labels = WIDGET_TEXTS

        def style_tools(bar):
            bar.set_attr({"datapath": ".style"})
            bar.menuline(caption="Reset style", icon="undo", labelPosition="tooltip",
                         action="gramlot_index.indexResetStyling")

        def widget_tools(bar):
            bar.set_attr({"datapath": "_gramlot.settings"})
            bar.menuline(caption=labels["reset"], icon="undo", labelPosition="tooltip",
                         action="gramlot_index.indexResetWidgets")

        general = section("appearance.theme", "Theme").div(
            class_="gramlot-settings-editor", data_settings_controls=True)
        style = section("appearance.style", "Style", tools=style_tools).div(
            class_="gramlot-settings-editor", datapath=".style", data_settings_controls=True)
        fields = general.formlet(columns=1, lbl_position="L", lbl_text_align="right",
                              box_c_width="100%", gap="8px 12px")
        prefix = self.settings_id or self.shell_id
        fields.filteringSelect(id=f"{prefix}-theme", lbl="Scheme", value="^.theme",
                               values="auto:System,light:Light,dark:Dark", width="min(100%, 12rem)", validate_notnull=True)
        fields.horizontalSlider(id=f"{prefix}-brightness", lbl="Brightness",
                                value="^.brightness", thin=True, min=-4, max=4, step=1, live=True,
                                width="min(100%, 12rem)")
        fields.colorpicker(id=f"{prefix}-tint", lbl="Tint", value="^.tint", live=True)
        fields.filteringSelect(id=f"{prefix}-focusRing", lbl="Focus ring", value="^.focusRing",
                               values="none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom", validate_notnull=True)
        group = fields.div(class_="gramlot-focus-editor", data_preset="^.focusRing")
        outline = group.formlet(datapath=".outline", columns=2, lbl_position="TL",
                                lbl_text_align="left", gap="8px 12px")
        outline.numberTextBox(id=f"{prefix}-outline-width", lbl="Width (px)", value="^.width",
                              dtype="L", min=1, max=6, validate_notnull=True)
        outline.filteringSelect(id=f"{prefix}-outline-style", lbl="Style", value="^.style",
                                values="solid:Solid,dashed:Dashed,dotted:Dotted,double:Double", validate_notnull=True)
        outline.colorpicker(id=f"{prefix}-outline-color", lbl="Color", value="^.color")
        outline.numberTextBox(id=f"{prefix}-outline-offset", lbl="Offset (px)", value="^.offset",
                              dtype="L", min=-6, max=6, validate_notnull=True)
        group.div("Preview", class_="gramlot-focus-preview")
        controls = style.formlet(columns=1, lbl_position="L", lbl_text_align="right", gap="2px 10px")
        controls.filteringSelect(id=f"{prefix}-baseTheme", lbl="Base theme",
                                 width="min(100%, 12rem)", value="^.name", values="^.names", validate_notnull=True)
        controls.filteringSelect(id=f"{prefix}-palette", lbl="Color variant",
                                 width="min(100%, 12rem)", value="^.palette", values="default:Theme default,indigo:Indigo,purple:Purple,green:Green,teal:Teal,orange:Orange,red:Red,neutral:Neutral", hidden="^.locked.palette", validate_notnull=True)
        for key, label in (("roundness", "Rounding"), ("density", "Spacing"),
                           ("fontSize", "Font size")):
            if key == "density":
                controls.slider2d(id=f"{prefix}-density", lbl=label, point="^.spacing",
                                  min=-50, max=50, step=0.1, curve="quadratic", hidden="^.locked.density")
                continue
            controls.horizontalSlider(id=f"{prefix}-{key}", lbl=label, value=f"^.{key}", width="min(100%, 10rem)",
                                      min=f"^.min.{key}", max=f"^.max.{key}", hidden=f"^.locked.{key}",
                                      step=1, live=True, thin=True)
        for key, label in (("bevel", "Curvature"),
                           ("iconSize", "Icon size"),
                           ("iconBoxPadding", "Icon box padding"),
                           ("iconBoxRadius", "Icon box radius")):
            row = controls.div(lbl=label, class_="gramlot-widget-scale", hidden=f"^.locked.{key}")
            row.horizontalSlider(id=f"{prefix}-{key}", aria_label=label, value=f"^.{key}", width="100%",
                                 min=f"^.min.{key}", max=f"^.max.{key}", step=1, live=True, thin=True)
            row.span(f"^.reading.{key}")
        controls.filteringSelect(id=f"{prefix}-labelPosition", lbl="Toolbar labels",
                                 width="min(100%, 12rem)", value="^.labelPosition", validate_notnull=True,
                                 values=("auto:Automatic,beside:Beside,below:Below,tooltip:Icons only"))
        controls.checkbox(id=f"{prefix}-motion", lbl="Animations",
                          value="^.motion", hidden="^.locked.motion", mode="switch")
        widgets = section("appearance.widgets", labels["widget"], tools=widget_tools).div(
            class_="gramlot-settings-editor")
        preview = widgets.div(class_="gramlot-widget-preview")
        preview.textbox(id=f"{prefix}-widget-preview", lbl="Name", value="Ada")
        preview.numberTextBox(lbl="Quantity", dtype="L", value=3)
        controls = widgets.formlet(datapath="_gramlot.settings", data_settings_controls=True,
                                   columns=1, lbl_position="L", lbl_text_align="right", gap="2px 10px")
        controls.radioButtonText(id=f"{prefix}-widget-variant", lbl=labels["variant"], cols=2,
                                 value="^.widgets.variant", default="theme",
                                 values="theme:Theme,card:Card")
        controls.filteringSelect(id=f"{prefix}-widget-position", lbl=labels["position"], value="^.lbl_position",
                                 values=labels["positions"], placeholder=labels["top"],
                                 width="min(100%, 12rem)", validate_notnull=True)
        for key, choices, custom in (("color", "colors", "customColor"),
                                     ("background", "backgrounds", "customBackground"),
                                     ("border", "borders", "customBorder")):
            row = controls.div(lbl=labels[key], class_="gramlot-widget-color", datapath=".widgets",
                               data_preset=f"^.{key}")
            row.filteringSelect(id=f"{prefix}-widget-{key}", aria_label=labels[key], value=f"^.{key}",
                                width="100%", values=labels[choices], default="theme",
                                validate_notnull=True, data_widget_sample=key, data_widget_color=f"^.{custom}")
            row.colorpicker(id=f"{prefix}-widget-{custom}", aria_label=labels[key], value=f"^.{custom}",
                            default="#000000", live=True)
        for key in ("radius", "shadow"):
            row = controls.div(lbl=labels[key], class_="gramlot-widget-scale")
            row.dataFormula(f".{key}Step", func="gramlot_index.indexWidgetStep", key=key,
                            role=f"^.widgets.{key}", _init=True)
            row.horizontalSlider(id=f"{prefix}-widget-{key}", aria_label=labels[key], value=f"^.{key}Step",
                                 width="100%", min=-1, max=5, step=1, live=True, thin=True)
            row.dataFormula(f".{key}StepLabel", func="gramlot_index.indexWidgetStepLabel",
                            step=f"^.{key}Step", _init=True)
            row.span(f"^.{key}StepLabel")
            row.dataController(func="gramlot_index.indexSetWidgetStep", key=key, step=f"^.{key}Step",
                               _userChanges=True)

    def main(self, root):
        shell = root.div(id=self.shell_id, datapath=self.datapath, class_="frame-page", height="100vh",
                         display="flex", flex_direction="column", min_height=0)
        frame = shell.borderContainer(node_label="frame", height="100%", flex="1",
                                      min_height=0)
        for region in ("top", "bottom", "left", "right", "center"):
            hook = getattr(self, region, None)
            if hook is not None:
                pane = frame.contentPane(region=region, node_label=region)
                hook(pane)
        self.behavior(shell)

    def center(self, pane):
        """The center exists even when a derived page leaves it empty."""

    def behavior(self, shell):
        """Optional inherited Page behavior, independent of region contents."""
