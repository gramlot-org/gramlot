"""Edit the Markdown source of a form field beside its live preview."""
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        form = root.div(datapath="note")
        form.dataSetter(".body", "# Reading list\n\nSome *emphasis*.\n\n* First edition\n* Second edition\n")
        form.textbox(value="^.title", lbl="Title")
        # split=True: the source at the left, the preview at the right, one Data value.
        form.markdownEditor(value="^.body", split=True, lbl="Body", height="360px")
        # The default editor edits the same value as rich text, for a narrow screen.
        form.markdownEditor(value="^.body", height="360px")
