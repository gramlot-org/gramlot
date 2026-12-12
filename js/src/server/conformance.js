/* @ts-self-types="./conformance.d.ts" */
/**
 * Conformance check of a running adapter against the server protocol GC-230, over HTTP.
 *
 * @module
 */
import {getUuid} from '@genrojs/toolbox';
import {AssertionError} from 'node:assert';
import {isDeepStrictEqual} from 'node:util';
import {Bag, BagSerializationError} from '@genrojs/bag';
import {toTytx} from '@genrojs/tytx';
import {readAnswer} from '../documents.js';

const OWNER_COOKIE = 'gramlot_owner';
const BOM = Buffer.from([0xef, 0xbb, 0xbf]);
const ANSWER_MEDIA_TYPE = 'application/jsonl';
const BOOTSTRAP = /<script type="module" nonce="([^"]+)">import \{PageBootstrap\} from ("[^"]*");await new PageBootstrap\((\{.*?\})\)\.run\(\);<\/script>/;

const expect = (rule, condition, message) => {
    if (!condition) throw new AssertionError({message: `${rule}: ${message}`});
};

const mediaType = headers => (headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();

const sleep = seconds => new Promise(done => setTimeout(done, seconds * 1000));

const RESOLVER_TOKEN = /::RSLV:([A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+)/g;

/** The labels and values of the first-level rows of the one Bag block of an RPC answer, read as JSON:
 * a reader without the key of the page cannot decode its signed resolvers. */
function valueLabels(text) {
    try {
        const lines = text.split(/\r?\n/).filter(line => line !== '');
        if (JSON.parse(lines[0]).__envelope.__blocks !== 1) return {};
        const rows = lines.slice(2, -1).map(line => JSON.parse(line));
        return Object.fromEntries(rows.filter(row => Array.isArray(row[0]) && row[0].length === 0)
            .map(row => [row[1], row[3]]));
    } catch {
        return {};
    }
}

/** The envelope of the RPC answer `text` (GC-230 §020); `value` is the Bag of its block when it has one. Null
 * when `text` is not an RPC answer. */
function decodedAnswer(text) {
    let envelope, blocks;
    try {
        [envelope, blocks] = readAnswer(text);
    } catch (error) {
        if (error instanceof SyntaxError || error instanceof BagSerializationError) return null;
        throw error;
    }
    if (blocks.length) envelope.value = blocks[0];
    return envelope;
}

/** The token with its first character changed. */
function changed(token) {
    return (token[0] === 'A' ? 'B' : 'A') + token.slice(1);
}

/** Run the checks of GC-230 §150 against the adapter at baseUrl (mount prefix included) with
 * the page pagePath; throw an AssertionError naming the rule of the first failure. pageTtl is the
 * `pageTtl` in seconds of the server of the adapter, short for the check to be fast; with it the check
 * also waits for the renewal and the expiry of a page (GC-230 §010), about 2.5 times pageTtl, and without
 * it that check is left out. The Python counterpart is src/gramlot/server/conformance.py: both run the
 * same list in the same order. */
export async function checkProtocol(baseUrl, pagePath, {pageTtl = null} = {}) {
    const base = new URL(baseUrl);
    const prefix = base.pathname.replace(/\/+$/, '');
    let owner = null;

    const request = async (method, path, {body = null, contentType = 'application/json', withOwner = true,
                                          ownerValue = null} = {}) => {
        const headers = body === null ? {} : {'Content-Type': contentType};
        if (withOwner && owner !== null) headers.Cookie = `${OWNER_COOKIE}=${ownerValue ?? owner}`;
        const response = await fetch(base.origin + path, {method, body, headers, redirect: 'manual'});
        return {status: response.status, headers: response.headers, body: await response.text()};
    };

    if (prefix) {
        const {status, headers} = await request('GET', prefix);
        expect('GC-230-105', status === 301 && (headers.get('location') ?? '').endsWith(`${prefix}/`),
            `GET ${prefix} answers ${status}, not 301 to ${prefix}/`);
    }

    const pageUrl = prefix + pagePath;
    const page = await request('GET', pageUrl);
    expect('GC-230-115', page.status === 200 && mediaType(page.headers) === 'text/html',
        `GET ${pageUrl} answers ${page.status} ${page.headers.get('content-type')}, not 200 text/html`);
    const match = BOOTSTRAP.exec(page.body);
    expect('GC-230-115', match !== null, `GET ${pageUrl} has no bootstrap module script`);
    const [, nonce, runtimeJson, bootstrapJson] = match;
    const runtimeUrl = JSON.parse(runtimeJson);
    const {config, resources} = JSON.parse(bootstrapJson);
    expect('GC-230-115', page.body.includes(`<script type="importmap" nonce="${nonce}">`),
        'the import map does not carry the bootstrap nonce');
    expect('GC-230-115', typeof config.rpcUrl === 'string' && typeof config.closeUrl === 'string'
        && Array.isArray(config.capabilities),
        `bootstrap config ${JSON.stringify(config)} lacks rpcUrl, closeUrl or a capabilities array`);
    expect('GC-230-010', typeof config.pageId === 'string' && /^Z[0-9A-Za-z]{21}$/.test(config.pageId),
        'bootstrap pageId must be a 22-character Toolbox identifier');
    const syntax = config.nameSyntax;
    expect('GC-230-010', syntax?.kind === 'regex' && typeof syntax.pattern === 'string' && Number.isInteger(syntax.flags),
        `bootstrap config nameSyntax ${JSON.stringify(syntax)} is not {kind: 'regex', pattern, flags}`);
    const expected = {runtime: [runtimeUrl, '/assets/gramlot.js'], rpc: [config.rpcUrl, '/gramlot/rpc'],
        close: [config.closeUrl, '/gramlot/close']};
    for (const [name, [url, path]] of Object.entries(expected)) {
        expect('GC-230-105', url === prefix + path, `bootstrap ${name} URL ${url}, not ${prefix + path}`);
    }

    const policy = page.headers.get('content-security-policy');
    if (policy !== null) {
        expect('GC-230-140', policy.includes(`'nonce-${nonce}'`), 'the Content-Security-Policy lacks the bootstrap nonce');
    }

    for (const line of page.headers.getSetCookie()) {
        const [pair, ...attributes] = line.split(';').map(part => part.trim());
        if (!pair.startsWith(`${OWNER_COOKIE}=`)) continue;
        const named = Object.fromEntries(attributes.map(attribute => {
            const [key, value = ''] = attribute.split('=');
            return [key.toLowerCase(), value];
        }));
        expect('GC-230-135', 'httponly' in named && named.samesite?.toLowerCase() === 'lax' && named.path === (prefix || '/'),
            `owner cookie without HttpOnly, SameSite=Lax and Path=${prefix || '/'}`);
        owner = pair.slice(OWNER_COOKIE.length + 1);
    }

    let response = await request('GET', runtimeUrl);
    expect('GC-230-110', response.status === 200 && mediaType(response.headers) === 'text/javascript',
        `GET ${runtimeUrl} answers ${response.status} ${response.headers.get('content-type')}, not 200 text/javascript`);
    response = await request('POST', runtimeUrl, {body: '{}'});
    expect('GC-230-110', response.status === 405, `POST ${runtimeUrl} answers ${response.status}, not 405`);

    const files = [...resources.css.map(url => [url, 'text/css']), ...resources.js.map(({url}) => [url, 'text/javascript'])];
    for (const [url, type] of files) {
        if (!url.startsWith('/') || url.startsWith('//')) continue;
        response = await request('GET', url);
        expect('GC-230-145', response.status === 200 && mediaType(response.headers) === type,
            `GET ${url} answers ${response.status} ${response.headers.get('content-type')}, not 200 ${type}`);
    }

    response = await request('GET', `${prefix}/gramlot-conformance-missing-page`);
    expect('GC-230-115', response.status === 404, `an unknown page answers ${response.status}, not 404`);
    for (const method of ['POST', 'HEAD', 'PUT', 'DELETE', 'PATCH']) {
        response = await request(method, pageUrl, {body: method === 'HEAD' ? null : '{}'});
        const allow = response.headers.get('allow');
        const allowed = (allow ?? '').split(',').map(item => item.trim());
        expect('GC-230-115', response.status === 405 && allowed.includes('GET') && !allowed.includes(method),
            `${method} ${pageUrl} answers ${response.status} with Allow ${JSON.stringify(allow)}, not 405 with Allow: GET`);
    }
    if (pagePath.endsWith('/')) {
        response = await request('GET', `${pageUrl}index.html`);
        expect('GC-230-115', response.status === 200 && mediaType(response.headers) === 'text/html',
            `GET ${pageUrl}index.html answers ${response.status}, not the page ${pageUrl}`);
    }

    const {pageId, rpcUrl: rpc} = config;
    const envelope = (contentType, name, params = {}, fields = {}) =>
        ({id: crypto.randomUUID(), pageId, contentType, name, params, ...fields});
    const parse = (text, decode) => {
        try { return decode(text); } catch { return null; }
    };
    /** POST the envelope sent to rpc; the response with the decoded answer as `received`. */
    const call = async (sent, options = {}) => {
        const answer = await request('POST', rpc, {...options, body: toTytx(sent)});
        return {...answer, received: decodedAnswer(answer.body)};
    };
    const outcome = async (rule, sent, code, label, options = {}) => {
        const {status, body, received} = await call(sent, options);
        const error = received?.error;
        expect(rule, status === 200 && error?.code === code,
            `${label} answers ${status} ${body.slice(0, 200)}, not 200 with the outcome ${code}`);
        return error;
    };

    response = await request('GET', rpc);
    expect('GC-230-120', response.status === 405, `GET ${rpc} answers ${response.status}, not 405`);
    for (const [path, rule, body] of [
        [rpc, 'GC-230-120', toTytx(envelope('data', 'check_endpoint', {value: 'invalid-byte'}))],
        [config.closeUrl, 'GC-230-125', JSON.stringify({pageId, value: 'invalid-byte'})],
    ]) {
        for (const contentType of ['text/plain', 'application/jsonp', 'application/json-extra', '']) {
            response = await request('POST', path, {body, contentType});
            expect(rule, response.status === 415, `${path} as ${JSON.stringify(contentType)} answers ${response.status}, not 415`);
        }
        // Keep JSON syntax valid: a replacing decoder would dispatch this body instead of rejecting it.
        const invalidUtf8 = Buffer.from(body);
        invalidUtf8[invalidUtf8.indexOf('invalid-byte')] = 0xff;
        response = await request('POST', path, {body: invalidUtf8});
        expect(rule, response.status === 400, `${path} with invalid UTF-8 inside a JSON string answers ${response.status}, not 400`);
    }
    for (const contentType of ['Application/JSON', 'application/json; charset=utf-8', 'application/json ; charset=UTF-8']) {
        response = await call(envelope('data', 'check_endpoint', {value: 'media-type'}), {contentType});
        expect('GC-230-120', response.status === 200 && response.received?.value === 'media-type',
            `rpc as ${contentType} answers ${response.status} ${response.body.slice(0, 200)}, not the endpoint value`);
        response = await request('POST', config.closeUrl, {body: JSON.stringify({pageId: getUuid()}), contentType});
        expect('GC-230-125', response.status === 200 && isDeepStrictEqual(parse(response.body, JSON.parse), {ok: true}),
            `close as ${contentType} answers ${response.status} ${response.body.slice(0, 200)}, not 200 {"ok": true}`);
    }
    // A leading byte order mark is removed by the decoding of the body (GC-230 §120).
    response = await request('POST', rpc, {body: Buffer.concat([BOM,
        Buffer.from(toTytx(envelope('data', 'check_endpoint', {value: 'bom'})))])});
    expect('GC-230-120', response.status === 200 && decodedAnswer(response.body)?.value === 'bom',
        `rpc with a leading byte order mark answers ${response.status} ${response.body.slice(0, 200)}, not the endpoint value`);
    response = await request('POST', config.closeUrl, {body: Buffer.concat([BOM,
        Buffer.from(JSON.stringify({pageId: getUuid()}))])});
    expect('GC-230-125', response.status === 200 && isDeepStrictEqual(parse(response.body, JSON.parse), {ok: true}),
        `close with a leading byte order mark answers ${response.status} ${response.body.slice(0, 200)}, not 200 {"ok": true}`);
    response = await request('POST', rpc, {body: '{'});
    expect('GC-230-120', response.status === 400, `rpc with invalid JSON answers ${response.status}, not 400`);
    const {pageId: omitted, ...withoutPageId} = envelope('source', 'main');
    const invalid = {'without pageId': withoutPageId, 'with params null': envelope('source', 'main', null),
        'with array params': envelope('source', 'main', []), 'with an unknown contentType': envelope('other', 'main')};
    for (const [label, sent] of Object.entries(invalid)) {
        response = await call(sent);
        expect('GC-230-120', response.status === 400, `rpc ${label} answers ${response.status}, not 400`);
    }

    const sent = envelope('source', 'main');
    response = await call(sent);
    const {received} = response;
    expect('GC-230-020', response.status === 200 && mediaType(response.headers) === ANSWER_MEDIA_TYPE
        && response.headers.get('x-tytx-transport') === 'jsonl'
        && received?.id === sent.id && received?.contentType === 'source' && received?.value instanceof Bag,
        `main answers ${response.status} ${response.headers.get('content-type')} ${response.body.slice(0, 200)}, not 200 `
        + `${ANSWER_MEDIA_TYPE} with an envelope line echoing id and contentType and the Source as one Bag block`);
    // The page belongs to the browser that opened it: a request without its cookies, or with another owner,
    // reaches it only as page_expired, and its close message leaves the page open.
    await outcome('GC-230-135', envelope('source', 'main'), 'page_expired', 'main without the cookies of the page',
        {withOwner: false});
    if (owner !== null) {
        await outcome('GC-230-135', envelope('source', 'main'), 'page_expired', 'main with another owner cookie',
            {ownerValue: `${owner}x`});
    }
    response = await request('POST', config.closeUrl, {body: JSON.stringify({pageId}), withOwner: false});
    expect('GC-230-135', response.status === 200, `close without the cookies of the page answers ${response.status}, not 200`);
    response = await call(envelope('data', 'check_endpoint', {value: 'owned'}));
    expect('GC-230-135', response.status === 200 && response.received?.value === 'owned',
        `after a close without the cookies of the page, check_endpoint answers ${response.status} `
        + `${response.body.slice(0, 200)}: the close of another owner closed the page`);

    await outcome('GC-230-025', envelope('source', 'main', {}, {pageId: getUuid()}), 'page_expired',
        'main of an unknown page');
    await outcome('GC-230-025', envelope('source', 'gramlot_conformance_missing'), 'not_found', 'an unknown fragment');
    await outcome('GC-230-025', envelope('data', 'gramlot_conformance_missing'), 'not_found', 'an unknown endpoint');
    await outcome('GC-230-025', envelope('data', 'main'), 'not_found', 'data main');
    // A method path never reaches a declared method through an inherited member.
    await outcome('GC-230-025', envelope('data', 'constructor'), 'not_found', 'data constructor');
    await outcome('GC-230-025', envelope('data', 'constructor.prototype.check_endpoint'), 'not_found',
        'data constructor.prototype.check_endpoint');
    await outcome('GC-230-025', envelope('source', 'constructor.prototype.check_fragment'), 'not_found',
        'source constructor.prototype.check_fragment');

    response = await call(envelope('source', 'check_fragment', {text: 'gramlot-conformance'}));
    const fragment = response.received?.value;
    expect('GC-230-015', response.status === 200 && fragment instanceof Bag && response.body.includes('gramlot-conformance'),
        `check_fragment answers ${response.status} ${response.body.slice(0, 200)}, not a fragment document with its params`);
    // The date crosses the wire typed (::D) and comes back as the same typed value.
    for (const value of [3, 'x', new Date(Date.UTC(2020, 0, 1))]) {
        response = await call(envelope('data', 'check_endpoint', {value}));
        expect('GC-230-015', response.status === 200 && isDeepStrictEqual(response.received?.value, value),
            `check_endpoint of ${JSON.stringify(value)} answers ${response.status} ${response.body.slice(0, 200)}, `
            + `not ${JSON.stringify(value)}`);
    }

    if (config.capabilities.includes('auth')) {
        response = await call(envelope('data', 'check_endpoint_auth'));
        const {received: answer} = response;
        expect('GC-230-030', response.status === 200 && answer !== null && typeof answer === 'object' && (!('error' in answer)
            ? 'value' in answer : ['not_authenticated', 'not_authorized'].includes(answer.error?.code)),
            `check_endpoint_auth answers ${response.status} ${response.body.slice(0, 200)}, not 200 with not_authenticated, `
            + 'not_authorized or a value');
    } else {
        await outcome('GC-230-030', envelope('data', 'check_endpoint_auth'), 'not_authenticated', 'check_endpoint_auth');
    }

    response = await call(envelope('source', 'check_fragment_auth'));
    const guarded = response.received?.value;
    expect('GC-230-030', response.status === 200 && guarded instanceof Bag && response.body.includes('check-public'),
        `check_fragment_auth answers ${response.status} ${response.body.slice(0, 200)}, not a fragment document`);
    if (!config.capabilities.includes('auth')) {
        expect('GC-230-030', !response.body.includes('check-refused'),
            `check_fragment_auth answers ${response.body.slice(0, 200)}, which contains the element of the refused auth rule`);
    }

    const error = await outcome('GC-230-025', envelope('data', 'check_endpoint_raise'), 'application_error',
        'check_endpoint_raise');
    expect('GC-230-025', typeof error.name === 'string' && error.name !== '' && error.message === 'check',
        `check_endpoint_raise answers the error ${JSON.stringify(error)}, not the exception name and the message 'check'`);

    // A server resolver in an answer travels signed for the page and runs with the resolver request.
    response = await call(envelope('data', 'check_resolver'));
    const tokens = [...response.body.matchAll(RESOLVER_TOKEN)].map(match => match[1]);
    expect('GC-230-015', response.status === 200 && tokens.length === 1,
        `check_resolver answers ${response.status} ${response.body.slice(0, 200)}, not a Bag with one signed resolver token`);
    response = await call(envelope('resolver', 'load', {payload: '::RSLV:' + tokens[0]}));
    expect('GC-230-015', response.status === 200 && valueLabels(response.body).depth === 1
        && [...response.body.matchAll(RESOLVER_TOKEN)].length === 1,
        `resolver load answers ${response.status} ${response.body.slice(0, 200)}, not the level of depth 1 with one signed resolver token`);
    await outcome('GC-230-015', envelope('resolver', 'load', {payload: '::RSLV:' + changed(tokens[0])}),
        'not_authorized', 'resolver load of a changed token');

    const close = config.closeUrl;
    response = await request('POST', close, {body: JSON.stringify({pageId})});
    const closed = parse(response.body, JSON.parse);
    expect('GC-230-125', response.status === 200 && mediaType(response.headers) === 'application/json' && isDeepStrictEqual(closed, {ok: true}),
        `close answers ${response.status} ${response.body}, not 200 {"ok": true}`);
    await outcome('GC-230-125', envelope('source', 'main'), 'page_expired', 'main after close');

    if (pageTtl !== null) {
        // A page opened now, used at 0.5 pageTtl and again at 1.2 pageTtl after its opening (0.7 after the first use,
        // which only the renewal by the first use lets succeed), then left idle for 1.3 pageTtl (GC-230 §010).
        response = await request('GET', pageUrl);
        const opened = BOOTSTRAP.exec(response.body);
        expect('GC-230-115', response.status === 200 && opened !== null,
            `GET ${pageUrl} answers ${response.status} without a bootstrap`);
        const timed = envelope('data', 'check_endpoint', {value: 'used'}, {pageId: JSON.parse(opened[3]).config.pageId});
        const timedCall = async label => {
            response = await call({...timed, id: crypto.randomUUID()});
            expect('GC-230-010', response.status === 200 && response.received?.value === 'used',
                `${label}, check_endpoint answers ${response.status} ${response.body.slice(0, 200)}, not the endpoint value`);
        };
        await sleep(pageTtl * 0.5);
        await timedCall('a call at 0.5 pageTtl after the opening');
        await sleep(pageTtl * 0.7);
        await timedCall('a call at 1.2 pageTtl after the opening, 0.7 pageTtl after the previous call');
        await sleep(pageTtl * 1.3);
        await outcome('GC-230-010', timed, 'page_expired', 'a call 1.3 pageTtl after the previous call');
    }
}
