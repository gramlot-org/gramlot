import {contentText} from './content-messages.js';
import {applyTextInputDefaults} from '../text-input-defaults.js';
/** Locally bundled optional ProseMirror engine, initialized only by markdownEditor. */
import {buttonStyle} from './button-styles.js';
import {EditorState} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';
import {Slice} from 'prosemirror-model';
import {toggleMark,setBlockType,wrapIn,lift,baseKeymap} from 'prosemirror-commands';
import {keymap} from 'prosemirror-keymap';
import {history,undo,redo,closeHistory} from 'prosemirror-history';
import {InputRule,inputRules,wrappingInputRule,textblockTypeInputRule,undoInputRule} from 'prosemirror-inputrules';
import {wrapInList,splitListItem,liftListItem,sinkListItem} from 'prosemirror-schema-list';
import {createMarkdownCodec} from './markdown-codec.js';
import {markdownRenderer as md} from './markdown-document.js';
import {positionPopup} from './popup.js';

const styleText=`${buttonStyle('.markdown-editor-form button')}
.markdown-editor-form input:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,1px)}
.markdown-editor-control{display:flex;flex-direction:column;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,#aaa);border-radius:var(--gramlot-radius-sm,4px);background:var(--gramlot-surface,white);color:var(--gramlot-ink,#243449)}
.markdown-content{flex:1;min-height:0;overflow:auto}.ProseMirror{padding:20px;min-height:100%;outline:0;white-space:pre-wrap;overflow-wrap:break-word;line-height:1.6}.ProseMirror:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}.ProseMirror pre,.ProseMirror code{font-family:var(--gramlot-sys-typescale-code-font,monospace)}
.ProseMirror ::selection,.ProseMirror::selection{background:var(--gramlot-color-secondary-bg,Highlight);color:var(--gramlot-color-secondary-bg-ink,HighlightText)}
.ProseMirror pre{white-space:pre-wrap;background:var(--gramlot-surface-subtle,#edf1f7);padding:12px}.ProseMirror li{position:relative}.ProseMirror img{max-width:100%}.ProseMirror a{color:var(--gramlot-action,LinkText)}.ProseMirror blockquote{border-left:3px solid var(--gramlot-border-control,#aaa);padding-left:16px;margin-left:0}.ProseMirror table{border-collapse:collapse}.ProseMirror td,.ProseMirror th{border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,#aaa);padding:6px 12px}.markdown-html-inline{font-family:var(--gramlot-sys-typescale-code-font,monospace);background:var(--gramlot-surface-subtle,#edf1f7);border-radius:var(--gramlot-radius-sm,4px);padding:0 2px}.markdown-source-block{border:1px dashed var(--gramlot-border-control,#aaa);padding:10px;margin:12px 0;background:var(--gramlot-surface-subtle,#edf1f7);white-space:normal}.ProseMirror-selectednode{outline:2px solid var(--gramlot-focus-ring,Highlight)}.ProseMirror-hideselection *::selection{background:transparent}.ProseMirror-hideselection{caret-color:transparent}
.markdown-editor-form{position:fixed;inset:auto;margin:0;padding:10px;box-shadow:var(--gramlot-sys-elevation-shadow-2,none);box-sizing:border-box;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,#aaa);border-radius:var(--gramlot-radius-sm,4px);background:var(--gramlot-surface,white);color:var(--gramlot-ink,#243449);font:inherit}
.markdown-editor-form:popover-open{display:grid;gap:6px;min-width:16rem}.markdown-editor-form label{display:grid;gap:2px}.markdown-editor-form input{font:inherit;min-height:max(var(--gramlot-field-height,20px),var(--gramlot-touch-target,0px));padding:4px 6px;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,#aaa);border-radius:var(--gramlot-radius-sm,4px);background:var(--gramlot-field-background,Field);color:var(--gramlot-ink,FieldText)}
.markdown-editor-form .markdown-editor-form-buttons{display:flex;gap:6px;justify-content:flex-end}.markdown-editor-form-error{color:var(--gramlot-error,CanvasText)}.markdown-editor-form-error:empty{display:none}`;
const styled=new WeakSet();
// The ProseMirror heading level of each heading tag of markdownEditor:paragraph.
const HEADING_LEVELS={h1:1,h2:2,h3:3,h4:4,h5:5,h6:6};
// Commands with a checked state.
const TOGGLES=new Set(['bold','italic','code','ul','ol','link']);
// Commands that open a form at their menuline.
const FORMS=new Set(['link','image']);

/**
 * Input rule that replaces the Markdown of an inline mark with the marked text.
 * Group 1 is the whole Markdown and group 2 is the text. Text that is already code is not changed.
 * A getAttrs result of false cancels the rule.
 */
function markInputRule(pattern,markType,getAttrs=()=>null) {
    return new InputRule(pattern,(state,match,start,end)=>{
        const from=start+match[0].length-match[1].length,marks=state.doc.resolve(from).marks();
        if(marks.some(mark=>mark.type===state.schema.marks.code))return null;
        const attrs=getAttrs(match);
        if(attrs===false)return null;
        return state.tr.replaceWith(from,end,state.schema.text(match[2],markType.create(attrs).addToSet(marks))).removeStoredMark(markType);
    });
}

/** Markdown input rules of the rich schema: headings, quote, lists, fenced code and the inline marks. New lists are tight, as typed. */
function markdownInputRules(schema) {
    const {strong,em,code,link}=schema.marks;
    return inputRules({rules:[
        markInputRule(/(?:^|[^*\\])(\*\*([^*\s](?:[^*]*[^*\s])?)\*\*)$/,strong),
        markInputRule(/(?:^|[^\w\\])(__([^_\s](?:[^_]*[^_\s])?)__)$/,strong),
        markInputRule(/(?:^|[^*\\])(\*([^*\s](?:[^*]*[^*\s])?)\*)$/,em),
        markInputRule(/(?:^|[^\w_\\])(_([^_\s](?:[^_]*[^_\s])?)_)$/,em),
        markInputRule(/(?:^|[^`\\])(`([^`]+)`)$/,code),
        markInputRule(/(?:^|[^!\\])(\[([^\]]+)\]\(([^()\s]+)\))$/,link,match=>md.validateLink(match[3]) ? {href:match[3]} : false),
        textblockTypeInputRule(/^(#{1,6})\s$/,schema.nodes.heading,match=>({level:match[1].length})),
        wrappingInputRule(/^\s*>\s$/,schema.nodes.blockquote),
        wrappingInputRule(/^\s*([-+*])\s$/,schema.nodes.bullet_list,{tight:true}),
        wrappingInputRule(/^(\d+)\.\s$/,schema.nodes.ordered_list,match=>({order:Number(match[1]),tight:true}),
            (match,node)=>node.childCount+node.attrs.order===Number(match[1])),
        textblockTypeInputRule(/^```$/,schema.nodes.code_block)
    ]});
}

export function createMarkdownEditor(host) {
    const document=host.ownerDocument;
    if (!styled.has(host.shadowRoot)) {const style=document.createElement('style');style.textContent=styleText;host.shadowRoot.append(style);styled.add(host.shadowRoot);}
    const content=document.createElement('div');content.className='markdown-content';host.control.append(content);
    const original=host.readControlValue(),codec=createMarkdownCodec(document),initialDoc=codec.parse(original);
    const {schema}=codec, {nodes,marks}=schema;
    const locked=()=>Boolean(host.parameters.readonly||host.parameters.disabled);
    let disposed=false,scheduled=false,lastHistory;
    // History publication and command state follow each transaction, once per microtask.
    function refresh() {
        if(scheduled)return;scheduled=true;
        queueMicrotask(()=>{
            scheduled=false;if(disposed)return;
            host.editorStateChanged();
            const current={canUndo:!locked()&&undo(view.state),canRedo:!locked()&&redo(view.state)};
            if(lastHistory&&current.canUndo===lastHistory.canUndo&&current.canRedo===lastHistory.canRedo)return;
            lastHistory=current;host.pageContext.publish('historyChanged',current);
        });
    }
    const save=()=>{if(!locked())host.pageContext.publish('save',{value:host.readControlValue()});return true;};
    const listItem=nodes.list_item;
    const view=new EditorView(content,{
        state:EditorState.create({doc:initialDoc,plugins:[markdownInputRules(schema),history(),
            keymap({'Mod-z':undo,'Mod-Shift-z':redo,'Mod-y':redo,Backspace:undoInputRule,
                'Mod-b':toggleMark(marks.strong),'Mod-i':toggleMark(marks.em),'Mod-`':toggleMark(marks.code),'Mod-s':save,
                Enter:splitListItem(listItem),Tab:sinkListItem(listItem),'Shift-Tab':liftListItem(listItem)}),
            keymap(baseKeymap)]}),
        editable:()=>!locked(),attributes:()=>({'aria-label':contentText(document, 'Markdown editor'),role:'textbox','aria-multiline':'true','aria-readonly':String(locked()),tabindex:host.parameters.disabled ? '-1':'0'}),
        handleDOMEvents:{blur:()=>{if(!disposed)host.editorBlurred();return false;},click:(_,event)=>{if(event.target.closest('a')){event.preventDefault();return true;}return false;}},
        // Pasted plain text is Markdown, except with Shift (plain). ProseMirror keeps text in a code block
        // as it is and joins the ends of the slice to the text around the cursor.
        clipboardTextParser:(text,_context,plain)=>plain ? null : new Slice(codec.parse(text).content,0,0),
        dispatchTransaction:transaction=>{
            if(disposed || (transaction.docChanged&&locked()))return;
            view.updateState(view.state.apply(transaction));
            if(transaction.docChanged)host.editorChanged(view.state.doc.eq(initialDoc) ? original : codec.serialize(view.state.doc));
            refresh();
        }
    });
    // The innermost ancestor of the selection start of one of `types`, with its depth.
    const ancestor=(state,types)=>{
        const {$from}=state.selection;
        for(let depth=$from.depth;depth>0;depth--)if(types.includes($from.node(depth).type))return {node:$from.node(depth),depth};
        return null;
    };
    const markActive=(state,type)=>{
        const {from,to,empty,$from}=state.selection;
        return empty ? Boolean(type.isInSet(state.storedMarks||$from.marks())) : state.doc.rangeHasMark(from,to,type);
    };
    const blockCommand=tag=>{
        if(tag==='blockquote')return (state,dispatch)=>ancestor(state,[nodes.blockquote]) ? lift(state,dispatch) : wrapIn(nodes.blockquote)(state,dispatch);
        if(tag==='p')return setBlockType(nodes.paragraph);
        if(tag==='pre')return setBlockType(nodes.code_block);
        return setBlockType(nodes.heading,{level:HEADING_LEVELS[tag]});
    };
    const blockChecked=(state,tag)=>{
        if(tag==='blockquote')return Boolean(ancestor(state,[nodes.blockquote]));
        const parent=state.selection.$from.parent;
        if(tag==='p')return parent.type===nodes.paragraph;
        if(tag==='pre')return parent.type===nodes.code_block;
        return parent.type===nodes.heading&&parent.attrs.level===HEADING_LEVELS[tag];
    };
    // A list command removes its own list type, converts the other one, or wraps the selection in a tight list.
    const listCommand=type=>(state,dispatch)=>{
        const list=ancestor(state,[nodes.bullet_list,nodes.ordered_list]);
        if(!list)return wrapInList(type,{tight:true})(state,dispatch);
        if(list.node.type===type)return liftListItem(listItem)(state,dispatch);
        if(dispatch)dispatch(state.tr.setNodeMarkup(state.selection.$from.before(list.depth),type));
        return true;
    };
    // Insert a node at the selection: in the text block, or as a block where the text block splits.
    const insertNode=type=>(state,dispatch,attrs={})=>{
        const {$from}=state.selection;
        let allowed=false;
        for(let depth=$from.depth;depth>=0&&!allowed;depth--)allowed=$from.node(depth).canReplaceWith($from.index(depth),$from.index(depth),type);
        if(!allowed)return false;
        if(dispatch)dispatch(state.tr.replaceSelectionWith(type.create(attrs)).scrollIntoView());
        return true;
    };
    const COMMANDS={undo,redo,bold:toggleMark(marks.strong),italic:toggleMark(marks.em),code:toggleMark(marks.code),
        ul:listCommand(nodes.bullet_list),ol:listCommand(nodes.ordered_list),
        outdent:liftListItem(listItem),indent:sinkListItem(listItem),
        link:toggleMark(marks.link,{href:''}),image:insertNode(nodes.image),hr:insertNode(nodes.horizontal_rule)};
    const commandOf=(name,parameters)=>name==='paragraph' ? blockCommand(parameters.tag) : COMMANDS[name];

    // The form of link and image, a popover at the activated menuline. It has no name in ProseMirror;
    // it plays the role of the Jodit forms of htmlEditor.
    const form=document.createElement('form');form.className='markdown-editor-form';
    form.setAttribute('popover','auto');form.setAttribute('role','dialog');
    host.shadowRoot.append(form);
    const closeForm=()=>{if(form.matches(':popover-open'))form.hidePopover();form.replaceChildren();form.onsubmit=null;};
    const field=(caption,value)=>{
        const label=document.createElement('label'),input=document.createElement('input');
        applyTextInputDefaults(input);
        label.textContent=caption;input.value=value;input.name=caption.toLowerCase();label.append(input);form.append(label);return input;
    };
    const button=(caption,type,action)=>{
        const element=document.createElement('button');element.type=type;element.textContent=caption;
        if(action)element.addEventListener('click',action);
        return element;
    };
    // The range of text with `mark` around the position `$pos`, in its text block.
    const markRange=($pos,mark)=>{
        const parent=$pos.parent, offset=$pos.parentOffset;
        let start=null,end=null,position=0;
        for(let index=0;index<parent.childCount;index++){
            const child=parent.child(index), next=position+child.nodeSize;
            if(mark.isInSet(child.marks)){if(start===null)start=position;end=next;}
            else if(start!==null&&start<=offset&&end>=offset)break;
            else {start=null;end=null;}
            position=next;
        }
        return {from:$pos.start()+start,to:$pos.start()+end};
    };
    const showForm=(name,sender)=>{
        closeForm();
        const state=view.state, {from,to,empty,$from}=state.selection;
        const current=name==='link' ? marks.link.isInSet(empty ? $from.marks() : state.doc.nodeAt(from)?.marks??[]) : null;
        // An empty selection inside a link edits the whole link.
        const range=current&&empty ? markRange($from,current) : {from,to};
        form.setAttribute('aria-label',name==='link' ? contentText(document, 'Link') : contentText(document, 'Image'));
        const url=field(contentText(document, 'URL'),current?.attrs.href??'');
        const text=name==='image' ? field(contentText(document, 'Description'),'') : null;
        const error=document.createElement('div');error.className='markdown-editor-form-error';error.setAttribute('role','alert');
        const buttons=document.createElement('div');buttons.className='markdown-editor-form-buttons';
        if(current)buttons.append(button(contentText(document, 'Remove'),'button',()=>{
            closeForm();view.dispatch(view.state.tr.removeMark(range.from,range.to,marks.link));view.focus();
        }));
        buttons.append(button(contentText(document, 'Cancel'),'button',()=>{closeForm();view.focus();}),button(contentText(document, 'Apply'),'submit'));
        form.append(error,buttons);
        form.onsubmit=event=>{
            event.preventDefault();
            const href=url.value.trim();
            if(!md.validateLink(href)){error.textContent=contentText(document, 'This URL is not allowed.');return;}
            closeForm();
            if(name==='image')insertNode(nodes.image)(view.state,view.dispatch,{src:href,alt:text.value||null});
            else applyLink(href,range);
            view.focus();
        };
        form.showPopover();positionPopup(form,host.commandAnchor(sender));url.focus();
    };
    // A link on the range; on an empty range, the URL as linked text.
    const applyLink=(href,{from,to})=>{
        const mark=marks.link.create({href});
        const transaction=from===to ? view.state.tr.insert(from,schema.text(href,[mark])) : view.state.tr.removeMark(from,to,marks.link).addMark(from,to,mark);
        view.dispatch(transaction.scrollIntoView());
    };
    const execute=(name,message)=>{
        if(locked())return false;
        if(FORMS.has(name)){
            if(!commandOf(name,message.parameters)(view.state))return false;
            return showForm(name,message.sender);
        }
        const done=commandOf(name,message.parameters)(view.state,view.dispatch,view);
        view.focus();
        return done;
    };
    const commandState=(name,parameters)=>{
        if(host.parameters.disabled)return TOGGLES.has(name)||name==='paragraph' ? {disabled:true,checked:false} : {disabled:true};
        const state=view.state, disabled=locked()||!commandOf(name,parameters)(state);
        if(name==='paragraph')return {disabled:locked(),checked:blockChecked(state,parameters.tag)};
        if(name==='ul'||name==='ol'){
            const list=ancestor(state,[nodes.bullet_list,nodes.ordered_list]);
            return {disabled,checked:list?.node.type===(name==='ul' ? nodes.bullet_list : nodes.ordered_list)};
        }
        if(TOGGLES.has(name))return {disabled,checked:markActive(state,{bold:marks.strong,italic:marks.em,code:marks.code,link:marks.link}[name])};
        return {disabled};
    };
    refresh();
    return {
        execute,commandState,
        replace(value){
            const doc=codec.parse(value), before=view.state.doc.content, after=doc.content;
            const from=before.findDiffStart(after);
            if(from===null)return;
            let {a:to,b:nextTo}=before.findDiffEnd(after);
            const overlap=from-Math.min(to,nextTo);
            if(overlap>0){to+=overlap;nextTo+=overlap;}
            const transaction=closeHistory(view.state.tr).replace(from,to,doc.slice(from,nextTo));
            // Data projection is allowed when readonly and must not echo a normalized value to Data.
            view.updateState(view.state.apply(transaction));
            view.updateState(view.state.apply(closeHistory(view.state.tr)));
            refresh();
        },
        configure(){view.setProps({editable:()=>!locked()});refresh();},
        undo(){return !locked()&&undo(view.state,view.dispatch,view);},
        redo(){return !locked()&&redo(view.state,view.dispatch,view);},
        focus(){view.focus();},
        destroy(){disposed=true;closeForm();form.remove();view.destroy();}
    };
}
