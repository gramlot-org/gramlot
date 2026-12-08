import {loadMarkdown} from './markdown-loader.js';
import {createMarkdownHtmlRenderer} from './markdown-html.js';

let renderHtml;

/** Render a sanitized fragment without loading the editor or creating a preview frame. */
export async function renderMarkdownHtml(text, document) {
    const {default: MarkdownIt} = await loadMarkdown();
    renderHtml ??= createMarkdownHtmlRenderer(MarkdownIt);
    return renderHtml(text, document);
}
