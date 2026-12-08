import createDOMPurify from 'dompurify';

/** Each consumer owns its parser. Sanitize rich Markdown in the target document. */
export function createMarkdownHtmlRenderer(MarkdownIt) {
    const parser = new MarkdownIt({html:true});
    return (text, document) => createDOMPurify(document.defaultView).sanitize(parser.render(text), {
        USE_PROFILES:{html:true}, FORBID_TAGS:['style','form','input','button','select','textarea'],
    });
}
