"""Edit the Markdown source of a form field beside its editable preview."""
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        form = root.div(datapath="note")
        form.dataSetter(".body", "# Reading list\n\nSome *emphasis*.\n\n* First edition\n* Second edition\n")
        form.textbox(value="^.title", lbl="Title")
        form.markdownEditor(value="^.body", split=True, height="360px")
