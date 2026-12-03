/* @ts-self-types="./source-handler.d.ts" */
/**
 * The Source of one Gramlot page and every change of it (`gramlot.src`).
 *
 * @module
 */
import {Bag} from '@genrojs/bag';
import {SourceBag, sourceBagFromTytx} from '@genrojs/builders';
import {Handler} from './handler.js';
import {GramlotBuilder} from '../builder/gramlot-builder.js';
import {GramlotBuilderBag} from '../builder/source.js';
import {readXmlRecipe, readXmlRecipeDocument} from '../builder/xml-recipe.js';
import {GramlotRenderer} from '../renderer/gramlot-renderer.js';
import {BindingRuntime} from '../binding/runtime.js';
import {LogicRegistry} from '../binding/logic.js';
import {CORE_LOGIC_GROUPS} from '../core-logic.js';
import {bundledCollections} from '../bundled-collections.js';
import {standardGrammar} from '../../dist/standard-grammar.js';

/**
 * The Source and every change of it. The construction order is the one of source plan §4.3: the Data
 * root is Builder's (`_dataroot` → `_root_` → `builder.data`) and the BindingRuntime subscribes to it
 * before the renderer observes the Source.
 */
export class SourceHandler extends Handler {
    constructor(gramlot, {collections, destination, subscriptions, nameSyntax}) {
        super(gramlot);
        // The BindingRuntime reaches the builder through gramlot.src while it attaches.
        gramlot.src = this;
        this.logicRegistry = new LogicRegistry(gramlot, CORE_LOGIC_GROUPS);
        this.createPageBuilder = () => SourceHandler.pageBuilder(collections, nameSyntax);
        this.builder = this.createPageBuilder();
        this.binding = new BindingRuntime(gramlot, {subscriptions});
        this.builder.binding = this.binding;
        this.binding.attach();
        this.source = this.builder.source;
        this.renderer = new GramlotRenderer(this.builder, this.source, destination, {binding: this.binding});
    }
    /**
     * The builder of the page. When the collections start with the standard collections in the order of the
     * prepared grammar (`dist/standard-grammar.js`, written by the build), the builder loads that grammar in one
     * step and composes only the collections after them; otherwise it composes each collection (GC-325 §165).
     */
    static pageBuilder(collections, nameSyntax) {
        const prepared = standardGrammar?.collections ?? [];
        const bundled = new Map(bundledCollections.map(collection => [collection.name, collection]));
        const standard = prepared.length > 0 && prepared.every((name, index) => collections[index] === bundled.get(name));
        if (!standard) return new GramlotBuilder(null, {collections, nameSyntax});
        const builder = new GramlotBuilder(null, {nameSyntax});
        builder.loadGrammar(standardGrammar.document, {replace: true});
        for (const collection of collections.slice(prepared.length)) builder.loadCollection(collection);
        return builder;
    }
    /** Start from an embedded typed Source using the same observed insertion as main. */
    startSource(wire) {
        if (!['ready', 'failed'].includes(this.gramlot.state)) {
            throw new Error(`Cannot start embedded Source while Gramlot is ${this.gramlot.state}`);
        }
        try { return this.mountMainSource(wire); }
        catch (error) { this.gramlot.state = 'failed'; throw error; }
    }
    /**
     * Validate and insert `main` (§5.1). When its installation fails after the insertion (its
     * NodeBindings closed again), `main` leaves the Source, so `start` or `startSource` can mount a
     * new one; the Data is not rolled back. A later error (`_init`, DOM) keeps `main` and its
     * NodeBindings (P12, no rollback).
     */
    mountMainSource(wire, initialData = null, sourceFormat) {
        let recipeData = null;
        if (sourceFormat === 'xml') {
            const recipe = readXmlRecipeDocument(wire, this.builder, this.renderer.destination.ownerDocument.defaultView.DOMParser);
            wire = recipe.source;
            recipeData = recipe.data;
            sourceFormat = undefined;
        }
        const source = this.prepareSource(wire, this.builder, sourceFormat);
        this.renderer.validateCandidate(source);
        if (initialData !== null && (!(initialData instanceof Bag) || initialData instanceof SourceBag)) {
            throw new TypeError('Initial page data must be a Data Bag');
        }
        if (recipeData) this.installInitialData(recipeData);
        if (initialData) this.installInitialData(initialData);
        try {
            this.source.setItem('main', source);
        } catch (error) {
            if (!this.binding.bindingFor(this.source.getNode('main'))) this.source.popNode('main');
            throw error;
        }
        this.gramlot.state = 'started';
        this.binding.pageStarted();
        this.binding.subscriptions.ready();
        return this.gramlot;
    }
    /** Apply the document's declared Data at the page root or at an editor's preview root. */
    installInitialData(data, destination = this.builder.data) {
        for (const node of data.getNodes()) {
            destination.setItem([node.label], node.getValue(), node.attr, '>', false, false);
        }
    }

    /**
     * Read an explicitly tagged XML recipe, a typed SourceBag or a TYTX wire into the target Builder.
     * The received Source activates its inline code: the only inline code the page runs. Activation is
     * here and not in the TYTX decoding, because a GramlotBuilderBag can also arrive inside Data.
     */
    prepareSource(wire, builder = this.builder, sourceFormat) {
        if (sourceFormat !== undefined) {
            if (sourceFormat !== 'xml') throw new TypeError(`Unknown Source format: ${sourceFormat}`);
            const {DOMParser} = this.renderer.destination.ownerDocument.defaultView;
            wire = readXmlRecipe(wire, builder, DOMParser);
        }
        if (wire instanceof SourceBag) {
            if (!(wire instanceof GramlotBuilderBag)) throw new TypeError('Source values must be GramlotBuilderBags');
            return wire.bindBuilder(builder).activateCode();
        }
        // A source envelope decodes its value: anything but a SourceBag or a TYTX text is not a Source.
        if (typeof wire !== 'string') throw new TypeError('Source value did not decode to SourceBag');
        const source = sourceBagFromTytx(wire, builder);
        if (!(source instanceof GramlotBuilderBag)) throw new TypeError('Source values must be GramlotBuilderBags');
        return source.activateCode();
    }

    /**
     * Replace one Source node's children only after incoming Source validation. Resolves true when the
     * fragment was mounted, false when it was not, undefined when a later call replaced this call.
     *
     * The request follows the rule of `target.requests` (NodeRequests), shared with the `remote` attribute:
     * one request in flight for the node; a call made during the flight sets a flag, the answer in flight is
     * then discarded (its call resolves false) and the marked call is sent. The last call wins: its `method` and
     * `params` replace the marked call, whose promise resolves with undefined. No debounce: the caller chooses the moment. The request lives as long as
     * the target's NodeBinding (P24): a DOM rebuild or a freeze keeps it, the removal of the target cancels it.
     * A method name outside the name syntax of the page (`nameSyntax`) rejects. The mounted fragment becomes the
     * one the `remote` of the target compares with `_cachedRemote`.
     *
     * `@source` / `registerSource` declare the fragments this method requests (GC-230 §035); the
     * `remote` attribute requests them declaratively (GC-095 §105).
     */
    async remoteSource(target, method, params = {}) {
        const rpc = this.gramlot.rpc;
        if (!rpc.transport?.call) throw new Error('Remote Source is unavailable without a server transport');
        const binding = this.binding.bindingFor(target);
        if (this.gramlot.state !== 'started' || !binding) throw new Error('Remote Source target is not mounted');
        return target.requests.submit(method, params, request => this.mountRemote(target, binding, request));
    }

    /**
     * Send the request `request` of `target`, whose NodeBinding is `binding`, and mount its fragment: the
     * `perform` of `remoteSource` and of the `remote` attribute. Resolves true when the fragment was mounted; a
     * request of a closed target sends nothing and resolves false.
     */
    async mountRemote(target, binding, request) {
        if (binding.closed || this.gramlot.state === 'disposed') return false;
        let applying = false;
        const current = () => this.gramlot.state !== 'disposed' && !request.ignored && !binding.closed;
        try {
            const wire = await binding.call('source', request);
            if (!current()) return false;
            const prepared = this.prepareSource(wire.value, target.builder, wire.sourceFormat);
            if (!current()) return false;
            this.renderer.validateCandidate(prepared, {replacingNode: target});
            applying = true;
            // The target's own prefix text belongs to the old body as well.
            target.setValue(prepared, true, {_text: null}, true);
            binding.remote?.fragmentMounted(request.method, request.text);
            return true;
        } catch (error) {
            if (!applying && !current()) return false;
            throw error;
        }
    }
}
