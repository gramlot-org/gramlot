/** Build the same small language menu for Python and JS from the core catalog.
 * Browser components must not download the full translation dictionary. */
import {readFile, writeFile} from 'node:fs/promises';

const resources = new URL('../../src/gramlot/resources/localization/', import.meta.url);
const text = await readFile(new URL('localization.jsonl', resources), 'utf8');
const codes = new Set();
for (const line of text.trim().split('\n')) {
    const {dict, key, context, ...translations} = JSON.parse(line);
    codes.add(dict);
    for (const language of Object.keys(translations)) codes.add(language);
}
const names = {};
for (const code of codes) {
    const name = new Intl.DisplayNames(code, {type:'language'}).of(code);
    names[code] = name[0].toLocaleUpperCase(code) + name.slice(1);
}
const manifest = JSON.stringify(names, null, 2) + '\n';
await writeFile(new URL('../../src/gramlot/page/languages.json', import.meta.url), manifest);
await writeFile(new URL('../src/languages.json', import.meta.url), manifest);
