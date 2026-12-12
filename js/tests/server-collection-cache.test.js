import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, mkdir, writeFile, symlink, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {GramlotFileServer} from '../src/server/gramlot-file-server.js';
import {GramlotBuilder} from '../src/builder/gramlot-builder.js';
import {collectionGraph} from '../src/server/collection-graph.js';
import {GramlotServer} from '../src/server/gramlot-server.js';
import {Page} from '../src/server/page.js';
const grammar=JSON.parse(await readFile(new URL('../../tests/fixtures/collections/controls.json',import.meta.url),'utf8'));
const record=(name,document=grammar,dependencies=[])=>({name,buildId:'sha256:'+'a'.repeat(64),grammar:document,module:`/collections/${name}/index.js`,css:[],dependencies});

test('page selection accumulates base declarations and orders named dependencies',()=>{
 const a=record('a'),b=record('b',grammar,['a']);
 class Parent extends Page {static gramlots=[a];}
 class Child extends Parent {static gramlots=[b,a];}
 const server=new GramlotServer();
 assert.deepEqual(server.pageCollections(Child),[...server.collections,a,b]);
 assert.deepEqual(server.pageCollections(Page),server.collections);
 assert.throws(()=>server.collectionGraph([b]),/Missing collection dependency/);
 assert.throws(()=>server.collectionGraph([a,{...a,buildId:'sha256:'+'b'.repeat(64)}]),/Conflicting/);
 assert.throws(()=>server.collectionGraph([{...a,dependencies:['b']},b]),/cycle/);
});

const schemaText=schema=>JSON.stringify(schema,(key,value)=>value instanceof Map?[...value]:value instanceof Set?[...value]:typeof value==='function'?String(value):value);

test('server shares the prepared schema but isolates builder state',()=>{
 let loads=0;
 class Builder extends GramlotBuilder {
  static defineGrammar(doc){loads++;return super.defineGrammar(doc);}
 }
 const server=new GramlotServer(),selected=[record('controls')];
 const Prepared=server.preparedBuilder(Builder,selected);
 assert.equal(server.preparedBuilder(Builder,selected),Prepared);
 assert.equal(loads,1);
 const left=new Prepared('left',{auth:()=>null}),auth=()=>'not_authorized',right=new Prepared('right',{auth});
 assert.equal(left.schema,right.schema);assert.equal(left.schema,Prepared._classSchema);
 left.root.statusText('left',{required_label:'Status'});
 left.data.setItem('secret','left');
 right.root.statusText('right',{required_label:'Status'});
 assert.equal(left.source.nodes.length,1);assert.equal(right.source.nodes.length,1);
 assert.equal(right.data.getItem('secret'),null);assert.equal(right.auth,auth);
 assert.notEqual(new GramlotBuilder().schema,Prepared._classSchema);
});

test('a request that changes its grammar does not change another request',()=>{
 const server=new GramlotServer(),selected=[record('controls')];
 const Prepared=server.preparedBuilder(GramlotBuilder,selected);
 const before=schemaText(Prepared._classSchema);
 const extra=structuredClone(grammar);extra.elements.localStatus=extra.elements.statusText;
 const changed=new Prepared();
 changed.loadCollection(extra);
 changed.root.localStatus('own',{required_label:'Status'});
 changed.root.statusText('kept',{required_label:'Status'});
 assert.notEqual(changed.schema,Prepared._classSchema);
 const other=new Prepared();
 assert.equal(other.schema.localStatus,undefined);
 assert.equal(schemaText(Prepared._classSchema),before);
});

test('prepared schema keeps only what the builder reads',()=>{
 const server=new GramlotServer();
 const Prepared=server.preparedBuilder(GramlotBuilder,server.collections);
 const textbox=Prepared._classSchema.textbox;
 assert.equal(Object.hasOwn(textbox,'doc'),false);
 assert.equal(Object.hasOwn(textbox._meta.gramlot_component,'examples'),false);
 assert.ok(textbox.attributes.parameters.length);
 const builder=new (server.preparedBuilder(GramlotBuilder,[record('controls')]))();
 assert.throws(()=>builder.root.statusText('without required_label'));
});

test('prepared builders are separate per builder class and collections',()=>{
 const server=new GramlotServer(),selected=[record('controls')];
 class SpecializedBuilder extends GramlotBuilder {}
 const base=server.preparedBuilder(GramlotBuilder,selected),specialized=server.preparedBuilder(SpecializedBuilder,selected);
 assert.ok(specialized.prototype instanceof SpecializedBuilder);assert.notEqual(specialized,base);
 assert.notEqual(server.preparedBuilder(GramlotBuilder,[...selected,record('other')]),base);
 assert.equal(server.preparedBuilder(GramlotBuilder,[]),GramlotBuilder);
 const changed=structuredClone(grammar);changed.elements.statusText.attributes.parameters=[];
 const fresh=new (server.preparedBuilder(GramlotBuilder,[record('controls',changed)]))();
 fresh.root.statusText('without required argument');
 assert.throws(()=>new base().root.statusText('missing'));
});

test('prepared schema equals the schema of a builder that loads the collections',()=>{
    const server=new GramlotServer();
    const Prepared=server.preparedBuilder(GramlotBuilder,server.collections);
    const builder=new GramlotBuilder();
    for(const collection of server.collections)builder.loadCollection(collection.grammar);
    // The same removal as stripPreparedSchema of the server: `doc` and the catalog examples.
    const schema=builder.schema;
    for(const declaration of Object.values(schema)){
        delete declaration.doc;
        const component=declaration._meta?.gramlot_component;
        if(component&&Object.hasOwn(component,'examples')){
            const {examples,...rest}=component;
            declaration._meta={...declaration._meta,gramlot_component:rest};
        }
    }
    assert.equal(schemaText(Prepared._classSchema),schemaText(schema));
    assert.deepEqual(Prepared._tagNames,builder.schemaTagNames);
    assert.equal(Prepared._classSchema.menu._meta.render_tag,'gramlot-menu');
});

test('file discovery imports candidates once without constructing pages or calling main',async t=>{
 const root=await mkdtemp(join(tmpdir(),'gramlot-discovery-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const pageModule=new URL('../src/server/page.js',import.meta.url).href;
 await writeFile(join(root,'a.js'),`import {Page as Base} from ${JSON.stringify(pageModule)}; export class Page extends Base {constructor(){throw Error('constructor during discovery');} main(){throw Error('main during discovery');}}`);
 await writeFile(join(root,'b.js'),`export {Page} from './a.js';`);
 await writeFile(join(root,'helper.js'),'export const ready=true;');
 for(const file of ['_private.js','.hidden.js','a_aux.js'])await writeFile(join(root,file),"throw Error('excluded candidate');");
 await mkdir(join(root,'_private'));await writeFile(join(root,'_private','index.js'),"throw Error('excluded directory');");
 await symlink(join(root,'a.js'),join(root,'link.js'));
 const server=new GramlotFileServer(root),classes=[];
 for await(const cls of server.iterPageClasses())classes.push(cls);
 assert.equal(classes.length,1);
 const repeated=[];for await(const cls of server.iterPageClasses())repeated.push(cls);
 assert.equal(repeated[0],classes[0]);
 await writeFile(join(root,'invalid.js'),'export const Page=42;');
 await assert.rejects(async()=>{for await(const cls of server.iterPageClasses())void cls;},/Invalid Page export/);
});

test('environment Page includes host collections without mutating imported classes',()=>{
 const a=record('a'),b=record('b');
 class Example extends Page {}
 const left=new GramlotServer({collections:[a,b]}),right=new GramlotServer({collections:[b]});
 const bound=left.environmentPage(Example);
 assert.equal(bound,left.environmentPage(Example));
 assert.ok(new bound() instanceof Example);
 assert.deepEqual(bound.gramlots,left.collections);
 assert.deepEqual(right.environmentPage(Example).gramlots,right.collections);
 assert.deepEqual(Example.gramlots,[]);
 assert.deepEqual(left.pageCollections(bound),left.collections);
});

test('selected collection roots include their dependencies exactly once in order', () => {
    const records = [record('other'), record('view', grammar, ['base']), record('base'), record('grid', grammar, ['base'])];
    assert.deepEqual(collectionGraph(records, ['grid', 'view', 'grid']).map(c => c.name), ['base', 'grid', 'view']);
    assert.deepEqual(collectionGraph(records, []), []);
    assert.throws(() => collectionGraph(records, ['missing']), /Missing collection dependency/);
});
