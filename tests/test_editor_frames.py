"""htmlEditor and markdownEditor compose a framePane with the canvas in its center and their toolbar in top.bar."""
import json
from pathlib import Path

import pytest
from gramlot import GramlotBuilder
from gramlot.page.builder import MARKDOWN_EDITOR_TOOLBAR

COLLECTIONS = [json.loads((Path(__file__).parents[1] / f'src/gramlot/collections/{name}.json').read_text())
               for name in ('layout', 'editors')]


def toolbar_entries(frame):
    """The command, '-' or submenu name of each line of the frame toolbar, in order."""
    return [node.attr.get('command') or ('-' if node.value == '-' else node.label) for node in frame.toolbar.value]


def test_markdown_editor_routes_canvas_parameters_and_composes_the_standard_toolbar():
    builder = GramlotBuilder(collections=COLLECTIONS)
    frame = builder.root.markdownEditor(datapath='doc', value='^.text', lbl='Body', live=False, canvas_nodeId='body')
    assert frame.node_tag == 'framePane'
    canvas = frame.center.value.get_node('canvas')
    assert canvas.node_tag == 'markdownEditorCanvas'
    assert {name: canvas.attr[name] for name in ('value', 'lbl', 'live', 'nodeId', 'frameTarget', 'height')} == {
        'value': '^.text', 'lbl': 'Body', 'live': False, 'nodeId': 'body', 'frameTarget': True, 'height': '100%'}
    assert frame.attr['datapath'] == 'doc' and 'value' not in frame.attr
    assert MARKDOWN_EDITOR_TOOLBAR == ('history', 'block', 'marks', 'lists', 'insert')
    # One divider between two groups; paragraph is a submenu.
    assert toolbar_entries(frame) == [name if name in ('-', 'paragraph') else f'markdownEditor:{name}' for name in (
        'undo', 'redo', '-', 'paragraph', '-', 'bold', 'italic', 'code', '-', 'ul', 'ol', 'outdent', 'indent', '-',
        'link', 'image', 'hr')]
    blocks = frame.toolbar.value.get_node('paragraph').value.get_nodes()[0].value
    assert [node.attr['parameters']['tag'] for node in blocks] == ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre']
    wire = builder.to_tytx()
    assert 'markdownEditorCanvas' in wire and 'markdownEditor:bold' in wire


def test_markdown_editor_without_toolbar_and_its_errors():
    builder = GramlotBuilder(collections=COLLECTIONS)
    frame = builder.root.markdownEditor(value='^plain', toolbar=False, height='200px')
    assert frame.attr['height'] == '200px'
    with pytest.raises(AttributeError, match='no toolbar'):
        frame.toolbar
    with pytest.raises(ValueError, match='toolbar requires a boolean or a list'):
        builder.root.markdownEditor(value='^x', toolbar='yes')
    with pytest.raises(ValueError, match='composed by markdownEditor'):
        builder.root.markdownEditor(value='^x', canvas_frameTarget=False)


def test_markdown_editor_split_composes_source_and_preview_and_its_errors():
    builder = GramlotBuilder(collections=COLLECTIONS)
    frame = builder.root.markdownEditor(datapath='doc', value='^.text', split=True, preview_allowHtml='^.html')
    panes = frame.center.value.get_nodes()[0]
    assert panes.node_tag == 'borderContainer'
    left, center = panes.value.get_nodes()
    canvas, preview = left.value.get_node('canvas'), center.value.get_node('preview')
    assert (left.attr['region'], left.attr['splitter'], center.attr['region']) == ('left', True, 'center')
    assert (canvas.node_tag, canvas.attr['language'], canvas.attr['value']) == ('codeMirror', 'markdown', '^.text')
    assert (preview.node_tag, preview.attr['value'], preview.attr['allowHtml']) == ('markdownPreview', '^.text', '^.html')
    with pytest.raises(AttributeError, match='no toolbar'):
        frame.toolbar
    with pytest.raises(ValueError, match='split requires a boolean'):
        builder.root.markdownEditor(value='^x', split='yes')
    with pytest.raises(ValueError, match=r'preview_\* options require split'):
        builder.root.markdownEditor(value='^x', preview_allowHtml=True)
    with pytest.raises(ValueError, match='split has no toolbar'):
        builder.root.markdownEditor(value='^x', split=True, toolbar=['bold'])
    with pytest.raises(ValueError, match='split requires value'):
        builder.root.markdownEditor(split=True)


def test_toolbar_option_chooses_groups_commands_and_dividers_for_both_editors():
    builder = GramlotBuilder(collections=COLLECTIONS)
    short = builder.root.markdownEditor(value='^x', toolbar=['history', 'bold', 'italic', '-', 'link', 'lists', 'hr'])
    assert toolbar_entries(short) == [f'markdownEditor:{name}' if name != '-' else name for name in (
        'undo', 'redo', '-', 'bold', 'italic', '-', 'link', '-', 'ul', 'ol', 'outdent', 'indent', '-', 'hr')]
    html = builder.root.htmlEditor(value='^x', toolbar=['bold', 'align', 'insert'])
    assert toolbar_entries(html) == ['htmlEditor:bold', 'align', '-', 'htmlEditor:link', 'htmlEditor:image',
                                     'htmlEditor:table', 'htmlEditor:hr']
    with pytest.raises(ValueError, match="markdownEditor toolbar: unknown entry 'underline'"):
        builder.root.markdownEditor(value='^x', toolbar=['bold', 'underline'])
    with pytest.raises(ValueError, match="'bold' is given twice"):
        builder.root.markdownEditor(value='^x', toolbar=['marks', 'bold'])
    with pytest.raises(ValueError, match='htmlEditor toolbar: no command'):
        builder.root.htmlEditor(value='^x', toolbar=['-'])
