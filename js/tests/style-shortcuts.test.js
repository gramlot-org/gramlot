import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JSDOM} from 'jsdom';
import {HtmlBuilder, SvgBuilder, sourceTarget} from '@genrojs/builders';
import {Gramlot, GramlotBuilder, GramlotHtmlRenderer, GramlotSvgRenderer} from '../src/index.js';

const python = process.env.GRAMLOT_TEST_PYTHON ?? 'python3';
const SVG = 'http://www.w3.org/2000/svg';
const HTML = 'http://www.w3.org/1999/xhtml';
const XLINK = 'http://www.w3.org/1999/xlink';

// The same Sources authored in JavaScript (CASES) and in Python (PYTHON_CASES), rendered to a string.
const CASES = {
    shortcuts(root) {
        root.div({background_color: 'red', rounded_top: 10, style_aspect_ratio: '16/9'});
        root.div('t', {style: 'color: red', color: 'blue'});
    },
    cssVariables(root) {
        root.div({background_color: '--gramlot-error', shadow: '--gramlot-shadow', id: '--x'});
        root.div({position_anchor: '--a', grid_area: '--g', transition_property: '--p', style_color: '--c'});
    },
    names(root) {
        root.div({data_role: 'x', aria_label: 'y', _class: 'c', html_width: 3});
        const svg = root.svg({xmlns_xlink: XLINK, data_kind: 'chart'});
        svg.rect({width: 10, font_size: 12, data_role: 'r', aria_label: 'q'});
        svg.g();
    },
    native(root) {
        root.canvas({width: 300, id: 'c'});
        root.img({width: 100, height: 50, alt: 'a'});
        root.table({width: '100%', border: 1});
        root.embed({width: 1, height: 2});
        root.div({width: 4});
    },
    nulls(root) {
        root.div({background_color: '^bg', color: 'blue', title: '^missing'});
        root.canvas({width: '^missing'});
    },
    text(root) {
        root.p({_text: 'hello'}).span('x');
        root.div(true);
        root.div(false);
    },
    mask(root, data) {
        data.setItem('m.empty', '');
        data.setItem('m.zero', 0);
        data.setItem('m.no', false);
        data.setItem('m.pct', 'a%sb');
        data.setItem('m.num', 1234.5);
        for (const name of ['none', 'empty', 'zero', 'no', 'pct']) root.div(`^m.${name}`, {mask: 'Ciao {}'});
        root.div('^m.num', {format: '#,##0.00', locale: 'it-IT', dtype: 'N'});
    },
    foreign(root) {
        root.svg().html({width: 5}).div({color: 'green', data_x: '1'});
    },
    dataElements(root) {
        root.dataSetter({destination_path: 'a', value: '^x'});
        root.dataSetter({destination_path: 'b', value: '=y'});
        root.dataSetter({destination_path: 'c', value: '==x+1'});
        root.dataSetter({destination_path: 'd', value: '${x}'});
        root.dataSetter({destination_path: 'e', value: '^.literal'});
        root.div('ok');
    },
    frameQuery(root, data) {
        data.setItem('term', 'caffè & #1');
        root.iframe({src: '../demo?x=a%20b&wrapper=old#child', src_wrapper: 'data,gallery',
            src_q: '^term', src_order_id: 0, src_flag: false, src_empty: '', src_missing: '^missing'});
        root.iframe({src: '^later', src_wrapper: 'data'});
        root.iframe({src: 'page#part', src_q: '^missing'});
    },
    srcdoc(root, data) {
        data.setItem('doc', '<script>run()</script>');
        data.setItem('w', 'x', {_wdg: {srcdoc: '<b>w</b>'}});
        root.iframe({title: 'p', srcdoc: '^doc'});
        root.iframe({srcdoc: '=doc'});
        root.iframe({srcdoc: '^missing'});
        root.iframe({srcdoc: '==doc'});
        root.iframe({srcdoc: '^doc:<p>{}</p>'});
        root.iframe({t: '^doc:<i>{}</i>', srcdoc: '^doc:<p>{t}</p>'});
        root.iframe({html_srcdoc: '^doc'});
        root.iframe('^w', {srcdoc: '<i>lit</i>'});
        root.iframe({srcdoc: '^doc', sandbox: 'allow-scripts'});
        root.iframe({srcdoc: '<p>lit</p>'});
        root.iframe({srcdoc: '<p>${t}</p>', t: 'lit'});
        root.div({title: '^doc'});
    },
};
const DOCUMENTS = {
    htmlRoot(root) {
        const html = root.html();
        html.head().title('t');
        html.body().div('x');
    },
    otherRoot(root) {
        root.div('x');
        root.div('y');
    },
};
const PYTHON_CASES = String.raw`
import json
from gramlot import GramlotBuilder

XLINK = "http://www.w3.org/1999/xlink"

def shortcuts(root, data):
    root.div(background_color="red", rounded_top=10, style_aspect_ratio="16/9")
    root.div("t", style="color: red", color="blue")

def cssVariables(root, data):
    root.div(background_color="--gramlot-error", shadow="--gramlot-shadow", id="--x")
    root.div(position_anchor="--a", grid_area="--g", transition_property="--p", style_color="--c")

def names(root, data):
    root.div(data_role="x", aria_label="y", _class="c", html_width=3)
    svg = root.svg(xmlns_xlink=XLINK, data_kind="chart")
    svg.rect(width=10, font_size=12, data_role="r", aria_label="q")
    svg.g()

def native(root, data):
    root.canvas(width=300, id="c")
    root.img(width=100, height=50, alt="a")
    root.table(width="100%", border=1)
    root.embed(width=1, height=2)
    root.div(width=4)

def nulls(root, data):
    root.div(background_color="^bg", color="blue", title="^missing")
    root.canvas(width="^missing")

def text(root, data):
    root.p(_text="hello").span("x")
    root.div(True)
    root.div(False)

def mask(root, data):
    data.set_item("m.empty", "")
    data.set_item("m.zero", 0)
    data.set_item("m.no", False)
    data.set_item("m.pct", "a%sb")
    data.set_item("m.num", 1234.5)
    for name in ("none", "empty", "zero", "no", "pct"):
        root.div(f"^m.{name}", mask="Ciao {}")
    root.div("^m.num", format="#,##0.00", locale="it-IT", dtype="N")

def foreign(root, data):
    root.svg().html(width=5).div(color="green", data_x="1")

def dataElements(root, data):
    root.dataSetter(destination_path="a", value="^x")
    root.dataSetter(destination_path="b", value="=y")
    root.dataSetter(destination_path="c", value="==x+1")
    root.dataSetter(destination_path="d", value="\u0024{x}")
    root.dataSetter(destination_path="e", value="^.literal")
    root.div("ok")

def frameQuery(root, data):
    data.set_item('term', 'caffè & #1')
    root.iframe(src='../demo?x=a%20b&wrapper=old#child', src_wrapper='data,gallery',
                src_q='^term', src_order_id=0, src_flag=False, src_empty='', src_missing='^missing')
    root.iframe(src='^later', src_wrapper='data')
    root.iframe(src='page#part', src_q='^missing')

def srcdoc(root, data):
    data.set_item("doc", "<script>run()</script>")
    data.set_item("w", "x", _attributes={"_wdg": {"srcdoc": "<b>w</b>"}})
    root.iframe(title="p", srcdoc="^doc")
    root.iframe(srcdoc="=doc")
    root.iframe(srcdoc="^missing")
    root.iframe(srcdoc="==doc")
    root.iframe(srcdoc="^doc:<p>{}</p>")
    root.iframe(t="^doc:<i>{}</i>", srcdoc="^doc:<p>{t}</p>")
    root.iframe(html_srcdoc="^doc")
    root.iframe("^w", srcdoc="<i>lit</i>")
    root.iframe(srcdoc="^doc", sandbox="allow-scripts")
    root.iframe(srcdoc="<p>lit</p>")
    root.iframe(srcdoc="<p>\u0024{t}</p>", t="lit")
    root.div(title="^doc")

def htmlRoot(root, data):
    html = root.html()
    html.head().title("t")
    html.body().div("x")

def otherRoot(root, data):
    root.div("x")
    root.div("y")

def rendered(case, **opts):
    builder = GramlotBuilder()
    case(builder.root, builder.data)
    return builder.render(**opts)

cases = {case.__name__: rendered(case) for case in (shortcuts, cssVariables, names, native, nulls, text, mask, foreign, dataElements, frameQuery, srcdoc)}
documents = {case.__name__: rendered(case, doctype=True) for case in (htmlRoot, otherRoot)}
print(json.dumps({"cases": cases, "documents": documents}))
`;

/** The string render of a JavaScript case. */
function rendered(authoring, opts = {}) {
    const builder = new GramlotBuilder();
    authoring(builder.root, builder.data);
    return builder.render(opts);
}

/** A live page with `authoring` mounted as its Source. */
function mounted(authoring) {
    const document = new JSDOM('<main id="gramlot-root"></main>').window.document;
    const app = new Gramlot({document, transport: false});
    const authored = new GramlotBuilder();
    authoring(authored.root, authored.data);
    app.src.startSource(authored.toTytx());
    return {document, app, main: app.src.source.getItem('main')};
}

const EXPECTED = {
    shortcuts: '<div style="background-color: red; aspect-ratio: 16/9; border-top-left-radius: 10px; border-top-right-radius: 10px"></div>'
        + '<div style="color: blue">t</div>',
    cssVariables: '<div id="--x" style="background-color: var(--gramlot-error); box-shadow: var(--gramlot-shadow)"></div>'
        + '<div style="position-anchor: --a; grid-area: --g; color: --c; transition-property: --p"></div>',
    names: '<div data-role="x" aria-label="y" class="c" width="3"></div>'
        + `<svg xmlns:xlink="${XLINK}" data-kind="chart"><rect width="10" font-size="12" data-role="r" aria-label="q" /><g></g></svg>`,
    native: '<canvas id="c" width="300"></canvas><img alt="a" width="100" height="50"/>'
        + '<table width="100%" border="1"></table><embed width="1" height="2"/><div style="width: 4"></div>',
    nulls: '<div style="color: blue"></div><canvas></canvas>',
    text: '<p>hello<span>x</span></p><div>true</div><div>false</div>',
    mask: '<div></div><div></div><div>Ciao 0</div><div>Ciao false</div><div>Ciao a%sb</div><div>1.234,50</div>',
    foreign: `<svg><foreignObject width="5" xmlns="${SVG}"><div xmlns="${HTML}" data-x="1" style="color: green"></div></foreignObject></svg>`,
    dataElements: '<div>ok</div>',
    frameQuery: '<iframe src="../demo?x=a%20b&amp;wrapper=data,gallery&amp;q=caff%C3%A8%20%26%20%231&amp;order_id=0&amp;flag=false#child"></iframe>'
        + '<iframe></iframe><iframe src="page#part"></iframe>',
    srcdoc: '<iframe sandbox="" title="p" srcdoc="&lt;script&gt;run()&lt;/script&gt;"></iframe>'
        + '<iframe sandbox="" srcdoc="&lt;script&gt;run()&lt;/script&gt;"></iframe>'
        + '<iframe sandbox=""></iframe><iframe sandbox=""></iframe>'
        + '<iframe sandbox="" srcdoc="&lt;p&gt;&lt;script&gt;run()&lt;/script&gt;&lt;/p&gt;"></iframe>'
        + '<iframe sandbox="" t="&lt;i&gt;&lt;script&gt;run()&lt;/script&gt;&lt;/i&gt;" srcdoc="&lt;p&gt;&lt;i&gt;&lt;script&gt;run()&lt;/script&gt;&lt;/i&gt;&lt;/p&gt;"></iframe>'
        + '<iframe sandbox="" srcdoc="&lt;script&gt;run()&lt;/script&gt;"></iframe>'
        + '<iframe sandbox="" srcdoc="&lt;b&gt;w&lt;/b&gt;">x</iframe>'
        + '<iframe srcdoc="&lt;script&gt;run()&lt;/script&gt;" sandbox="allow-scripts"></iframe>'
        + '<iframe srcdoc="&lt;p&gt;lit&lt;/p&gt;"></iframe><iframe srcdoc="&lt;p&gt;${t}&lt;/p&gt;" t="lit"></iframe>'
        + '<div title="&lt;script&gt;run()&lt;/script&gt;"></div>',
};

test('Python and JavaScript GramlotHtmlRenderer give identical strings for the same Source', () => {
    const py = JSON.parse(execFileSync(python, ['-c', PYTHON_CASES], {encoding: 'utf8'}));
    const js = Object.fromEntries(Object.entries(CASES).map(([name, authoring]) => [name, rendered(authoring)]));
    assert.deepEqual(js, py.cases);
    assert.deepEqual(js, EXPECTED);
    const documents = Object.fromEntries(Object.entries(DOCUMENTS)
        .map(([name, authoring]) => [name, rendered(authoring, {doctype: true})]));
    assert.deepEqual(documents, py.documents);
    assert.deepEqual(documents, {
        htmlRoot: '<!doctype html><html><head><title>t</title></head><body><div>x</div></body></html>',
        otherRoot: '<!doctype html><html><div>x</div><div>y</div></html>',
    });
});

test('GramlotBuilder renders through GramlotHtmlRenderer, and SVG nodes through one GramlotSvgRenderer it owns', () => {
    const builder = new GramlotBuilder();
    const renderer = builder.renderer_html;
    assert.ok(renderer instanceof GramlotHtmlRenderer);
    assert.equal(renderer.getRender(builder), renderer);
    const html = new HtmlBuilder();
    assert.equal(renderer.getRender(html), renderer);
    const svg = new SvgBuilder();
    const svgRenderer = renderer.getRender(svg);
    assert.ok(svgRenderer instanceof GramlotSvgRenderer);
    assert.equal(svgRenderer.owner, renderer);
    assert.equal(renderer.getRender(svg), svgRenderer);
});

test('the attribute prefix html_ is the literal attribute and gramlot_ is an error', () => {
    assert.equal(rendered(root => root.div({html_width: 3, html_color: 'x'})), '<div width="3" color="x"></div>');
    assert.throws(() => rendered(root => root.div({gramlot_width: 1})),
        /gramlot_width: the attribute prefix 'gramlot_' is not accepted; use the prefix 'html_'/);
});

test('style shortcuts, names and noConvertStyle reach the live DOM', () => {
    const {document, app} = mounted(root => {
        root.div({id: 'panel', background_color: 'red', rounded_top: 10, style_aspect_ratio: '16/9',
            data_role: 'x', aria_label: 'y', _class: 'c'});
        root.div('t', {id: 'mixed', style: 'color: red', color: 'blue'});
        root.canvas({id: 'canvas', width: 300});
        root.img({id: 'image', width: 100});
        root.table({id: 'table', width: '100%', border: 1});
        const svg = root.svg({id: 'drawing', xmlns_xlink: XLINK, data_kind: 'chart'});
        svg.rect({id: 'rect', width: 10, font_size: 12, data_role: 'r'});
        svg.html({id: 'foreign', width: 80}).div({id: 'inner', color: 'green'});
    });
    const panel = document.getElementById('panel');
    assert.equal(panel.style.backgroundColor, 'red');
    assert.equal(panel.style.aspectRatio, '16 / 9');
    assert.equal(panel.style.borderTopLeftRadius, '10px');
    assert.equal(panel.getAttribute('data-role'), 'x');
    assert.equal(panel.getAttribute('aria-label'), 'y');
    assert.equal(panel.getAttribute('class'), 'c');
    assert.equal(panel.hasAttribute('background_color'), false);
    assert.equal(document.getElementById('mixed').getAttribute('style'), 'color: blue');
    for (const id of ['canvas', 'image']) {
        assert.equal(document.getElementById(id).hasAttribute('style'), false);
    }
    assert.equal(document.getElementById('canvas').getAttribute('width'), '300');
    assert.equal(document.getElementById('image').getAttribute('width'), '100');
    assert.equal(document.getElementById('table').getAttribute('width'), '100%');
    assert.equal(document.getElementById('table').getAttribute('border'), '1');
    const drawing = document.getElementById('drawing');
    assert.equal(drawing.getAttribute('xmlns:xlink'), XLINK);
    assert.equal(drawing.getAttribute('data-kind'), 'chart');
    const rect = document.getElementById('rect');
    assert.equal(rect.namespaceURI, SVG);
    assert.equal(rect.getAttribute('width'), '10');
    assert.equal(rect.getAttribute('font-size'), '12');
    assert.equal(rect.getAttribute('data-role'), 'r');
    assert.equal(rect.hasAttribute('style'), false);
    assert.equal(document.getElementById('inner').namespaceURI, HTML);
    assert.equal(document.getElementById('inner').style.color, 'green');
    app.dispose();
});

test('setAttr updates a shortcut in style and a noConvertStyle attribute natively, on the same element (R16)', () => {
    const {document, app, main} = mounted(root => {
        root.div({id: 'panel', background_color: 'red', color: 'blue'});
        root.canvas({id: 'canvas', width: 300});
    });
    const [panelNode, canvasNode] = main.getNodes();
    const panel = document.getElementById('panel');
    const canvas = document.getElementById('canvas');
    panelNode.setAttr({background_color: 'green'});
    assert.strictEqual(document.getElementById('panel'), panel);
    assert.equal(panel.style.backgroundColor, 'green');
    assert.equal(panel.style.color, 'blue');
    panelNode.setAttr({background_color: null});
    assert.equal(panel.style.backgroundColor, '');
    assert.equal(panel.style.color, 'blue');
    assert.equal(panel.getAttribute('style').includes('null'), false);
    canvasNode.setAttr({width: 400});
    assert.strictEqual(document.getElementById('canvas'), canvas);
    assert.equal(canvas.getAttribute('width'), '400');
    assert.equal(canvas.hasAttribute('style'), false);
    canvasNode.setAttr({width: null});
    assert.equal(canvas.hasAttribute('width'), false);
    app.dispose();
});

test('an SVG setAttr keeps SVG names and no style; the live text uses mask and _text as the string render', () => {
    const {document, app, main} = mounted(root => {
        root.svg().rect({id: 'rect', width: 1, font_size: 2});
        root.div('v', {id: 'masked', mask: 'Ciao {}'});
        root.p({id: 'mixed', _text: 'hello'}).span('x');
    });
    const rectNode = sourceTarget(main.getNodes()[0].value.getNodes()[0]);
    const rect = document.getElementById('rect');
    rectNode.setAttr({font_size: 5, data_role: 'r'});
    assert.strictEqual(document.getElementById('rect'), rect);
    assert.equal(rect.getAttribute('font-size'), '5');
    assert.equal(rect.getAttribute('data-role'), 'r');
    assert.equal(rect.hasAttribute('style'), false);
    const masked = document.getElementById('masked');
    assert.equal(masked.textContent, 'Ciao v');
    for (const name of ['mask', 'format', 'places']) assert.equal(masked.hasAttribute(name), false);
    main.getNodes()[1].setValue('w');
    assert.equal(document.getElementById('masked').textContent, 'Ciao w');
    assert.equal(document.getElementById('mixed').textContent, 'hellox');
    assert.equal(document.getElementById('mixed').hasAttribute('_text'), false);
    app.dispose();
});

const INVALID_STYLE_CLASS = [[], ['card'], {}, {color: 'red'}, true, false, 0, 12, 1.5];
const STYLE_CLASS_NAMES = ['style', 'class', '_class', 'html_style', 'html_class'];

test('style/class reject non-strings in static and initial live rendering', () => {
    for (const name of STYLE_CLASS_NAMES) for (const value of INVALID_STYLE_CLASS) {
        assert.throws(() => rendered(root => root.div({[name]: value})), /style|class/);
        assert.throws(() => rendered((root, data) => {
            data.setItem('candidate', value);
            root.div({[name]: '^candidate'});
        }), /style|class/);
        assert.throws(() => mounted(root => root.div({[name]: value})), /style|class/);
    }
});

test('style/class Data projection rejects invalid values, preserves DOM and recovers with string/null', () => {
    for (const name of STYLE_CLASS_NAMES) {
        const {app, document} = mounted(root => root.div({id: 'candidate', [name]: '^candidate'}));
        try {
            const element = document.getElementById('candidate');
            const attr = name.includes('style') ? 'style' : 'class';
            const valid = attr === 'style' ? 'color: red' : 'card';
            for (const value of INVALID_STYLE_CLASS) {
                app.data.setItem('candidate', valid);
                assert.equal(element.getAttribute(attr), valid);
                assert.throws(() => app.data.setItem('candidate', value), /must be a string or null/);
                assert.equal(element.getAttribute(attr), valid);
                app.data.setItem('candidate', null);
                assert.equal(element.hasAttribute(attr), false);
                assert.equal(document.getElementById('candidate'), element);
            }
        } finally { app.dispose(); }
    }
});

test('style/class inline expressions validate their result, while static rendering defers them', () => {
    assert.equal(rendered(root => root.div({style: '==42', class: '==false'})), '<div></div>');
    for (const name of ['style', 'class']) {
        assert.throws(() => mounted(root => root.div({[name]: '==42'})), /must be a string or null/);
    }
});

test('initial resolved Data and later Source edits use the style/class contract', () => {
    for (const name of STYLE_CLASS_NAMES) {
        for (const value of INVALID_STYLE_CLASS) {
            const document = new JSDOM('<main id="gramlot-root"></main>').window.document;
            const app = new Gramlot({document, transport: false});
            try {
                app.data.setItem('candidate', value);
                const builder = new GramlotBuilder();
                builder.root.div({[name]: '^candidate'});
                assert.throws(() => app.src.startSource(builder.source), /must be a string or null/);
            } finally { app.dispose(); }
        }
        const {app, document, main} = mounted(root => root.div({id: 'candidate'}));
        try {
            const node = main.getNodes()[0];
            const element = document.getElementById('candidate');
            const attr = name.includes('style') ? 'style' : 'class';
            const valid = attr === 'style' ? 'color: red' : 'card';
            for (const value of INVALID_STYLE_CLASS) {
                node.setAttr({[name]: valid});
                assert.throws(() => node.setAttr({[name]: value}), /style|class/);
                assert.equal(element.getAttribute(attr), valid);
                node.setAttr({[name]: null});
                assert.equal(element.hasAttribute(attr), false);
                assert.equal(document.getElementById('candidate'), element);
            }
        } finally { app.dispose(); }
    }
});

test('SVG, sub-builder boundaries and render_attributes cannot bypass style/class validation', () => {
    for (const name of ['style', 'class']) for (const value of INVALID_STYLE_CLASS) {
        for (const authoring of [
            root => root.svg({[name]: value}),
            root => root.svg().rect({[name]: value}),
            root => root.div({_meta: {render_attributes: {[name]: value}}}),
        ]) assert.throws(() => rendered(authoring), /must be a string or null/);
    }
    for (const name of ['style', 'class']) {
        const {app, document} = mounted(root => root.svg().rect({id: 'shape', [name]: '^candidate'}));
        try {
            app.data.setItem('candidate', name === 'style' ? 'fill: red' : 'shape');
            assert.throws(() => app.data.setItem('candidate', false), /must be a string or null/);
            app.data.setItem('candidate', null);
            assert.equal(document.getElementById('shape').hasAttribute(name), false);
        } finally { app.dispose(); }
    }
});

// Decision d-float (review 0.3.5): the static number text differs and is documented in GC-095 §090.
// The same Source as test_static_number_text_follows_python_str in tests/test_renderers.py.
test('static number text: Python str(1.0) gives 1.0, JavaScript String(1.0) gives 1; a string is the same', () => {
    const py = execFileSync(python, ['-c', `
from gramlot import GramlotBuilder
builder = GramlotBuilder()
builder.root.p(1.0)
builder.root.p("1.00")
builder.root.p(2.5)
print(builder.render(), end="")
`], {encoding: 'utf8'});
    assert.equal(py, '<p>1.0</p><p>1.00</p><p>2.5</p>');
    assert.equal(rendered(root => { root.p(1.0); root.p('1.00'); root.p(2.5); }), '<p>1</p><p>1.00</p><p>2.5</p>');
});


test('iframe src_* uses local bindings, waits for src and updates the same frame from the original URL', () => {
    const {document, app, main} = mounted(root => {
        root.div({datapath: 'panel'}).iframe({lazy: false, src: '^.url', src_wrapper: '^.mode', src_q: '^.query'});
    });
    const frame = document.querySelector('iframe');
    const node = main.getNodes()[0].value.getNodes()[0];
    app.data.setItem('panel.mode', 'data');
    assert.equal(frame.hasAttribute('src'), false);
    assert.equal(frame.hasAttribute('src_wrapper'), false);
    app.data.setItem('panel.url', '../page#child');
    assert.equal(frame.getAttribute('src'), '../page?wrapper=data#child');
    app.data.setItem('panel.query', 'a+b');
    app.data.setItem('panel.mode', 'data,gallery');
    assert.equal(frame.getAttribute('src'), '../page?wrapper=data,gallery&q=a%2Bb#child');
    app.data.setItem('panel.query', null);
    node.setAttr({src_wrapper: 'gallery'});
    assert.equal(frame.getAttribute('src'), '../page?wrapper=gallery#child');
    assert.equal(node.getAttr('src'), '^.url');
    app.data.setItem('panel.url', null);
    assert.equal(frame.hasAttribute('src'), false);
    assert.equal(document.querySelector('iframe'), frame);
    app.dispose();
});
