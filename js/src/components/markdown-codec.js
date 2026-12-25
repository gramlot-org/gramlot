import {contentText} from './content-messages.js';
import {Schema} from 'prosemirror-model';
import {schema as baseSchema,MarkdownParser,MarkdownSerializer,defaultMarkdownParser,defaultMarkdownSerializer} from 'prosemirror-markdown';
import MarkdownIt from '@gramlot/gramlot/markdown';
import {markdownRenderer as md} from './markdown-document.js';

/** Opaque source blocks keep syntax outside the rich editor's supported schema.
 * Inline HTML is an opaque inline node in its paragraph: the rich editor shows its source as text. */
export function createMarkdownCodec(document) {
    const image = {...baseSchema.spec.nodes.get('image'), parseDOM:[{tag:'img[src]', getAttrs:dom=>
        md.validateLink(dom.getAttribute('src')) ? {src:dom.getAttribute('src'),alt:dom.getAttribute('alt'),title:dom.getAttribute('title')} : false}]};
    const link = {...baseSchema.spec.marks.get('link'), parseDOM:[{tag:'a[href]', getAttrs:dom=>
        md.validateLink(dom.getAttribute('href')) ? {href:dom.getAttribute('href'),title:dom.getAttribute('title')} : false}]};
    // A heading takes inline HTML too, as a paragraph does.
    const heading = {...baseSchema.spec.nodes.get('heading'), content:'(text | image | html_inline)*'};
    const schema = new Schema({nodes:baseSchema.spec.nodes.update('image',image).update('heading',heading).append({source_block:{group:'block',atom:true,
        attrs:{source:{}},toDOM:node=>{
            const element=document.createElement('div');element.className='markdown-source-block';
            element.contentEditable='false';element.title=contentText(document, 'Preserved Markdown block — edit in Code');
            element.innerHTML=md.render(node.attrs.source);return element;
        }},html_inline:{group:'inline',inline:true,atom:true,attrs:{value:{}},
        toDOM:node=>['span',{class:'markdown-html-inline','data-value':node.attrs.value,title:contentText(document, 'Preserved HTML — edit in Code')},node.attrs.value],
        parseDOM:[{tag:'span.markdown-html-inline[data-value]',getAttrs:dom=>({value:dom.getAttribute('data-value')})}]}}),
        marks:baseSchema.spec.marks.update('link',link)});
    // The tokenizer of the rich schema: CommonMark with HTML, so that inline HTML becomes html_inline tokens.
    const tokenizer = new MarkdownIt('commonmark',{html:true});
    const parser = new MarkdownParser(schema,tokenizer,{...defaultMarkdownParser.tokens,
        html_inline:{node:'html_inline',getAttrs:token=>({value:token.content})}});
    const serializer = new MarkdownSerializer({...defaultMarkdownSerializer.nodes,
        source_block:(state,node)=>{state.text(node.attrs.source,false);state.closeBlock(node);},
        html_inline:(state,node)=>state.text(node.attrs.value,false)},defaultMarkdownSerializer.marks);
    function parse(value) {
        if (typeof value !== 'string') throw new TypeError('Markdown editor value must be a string');
        const opaque=source=>schema.nodes.source_block.create({source});
        if (/^ {0,3}\[[^\]]+\]:/m.test(value) || /^---\r?\n/.test(value)) return schema.node('doc',null,[opaque(value)]);
        const lines=value.split('\n'),tokens=md.parse(value,{}),nodes=[];
        for (const token of tokens) {
            if (token.level!==0 || !token.map || token.nesting===-1) continue;
            const source=lines.slice(token.map[0],token.map[1]).join('\n');
            // HTML blocks stay opaque blocks; inline HTML goes to the parser as html_inline nodes.
            const complex=!['fence','code_block'].includes(token.type) && (md.parse(source,{}).some(item=>item.type==='table_open') || tokenizer.parse(source,{}).some(item=>item.type==='html_block') || /~~/.test(source) || /^\s*[-+*]\s+\[[ xX]\]/m.test(source));
            if (complex) nodes.push(opaque(source));
            else parser.parse(source).content.forEach(node=>nodes.push(node));
        }
        return schema.node('doc',null,nodes.length ? nodes : [schema.node('paragraph')]);
    }
    return {schema,parse,serialize:doc=>serializer.serialize(doc)};
}
