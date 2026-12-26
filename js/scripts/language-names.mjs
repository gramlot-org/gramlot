/** Build the language menu and the public standard control dictionaries.
 * Browser components must not download the full translation dictionary. */
import {readFile, writeFile} from 'node:fs/promises';

const resources = new URL('../../src/gramlot/resources/localization/', import.meta.url);
const text = await readFile(new URL('localization.jsonl', resources), 'utf8');
// Only declared English control labels may enter the public runtime.
const modules = JSON.parse(await readFile(new URL('./control-messages.json', import.meta.url), 'utf8'));
const {sourceLanguage, languages} = JSON.parse(await readFile(new URL('config.json', resources), 'utf8'));
if (sourceLanguage !== 'en' || !Array.isArray(languages) ||
    new Set([sourceLanguage, ...languages]).size !== languages.length + 1)
    throw new Error('Invalid core localization configuration');
const requested = new Set(Object.values(modules).flat());
const messages = new Map();
const fields = text => [...new Set(text.match(/\{(?:#|[a-zA-Z_]\w*)\}/g))].sort().join(',');
const codes = new Set([sourceLanguage, ...languages]);
for (const line of text.trim().split('\n')) {
    const {dict, key, context, ...translations} = JSON.parse(line);
    if (dict === 'en' && context === undefined && requested.has(key)) {
        if (messages.has(key)) throw new Error('Duplicate control message: ' + key);
        const variants = {};
        for (const [lang, value] of Object.entries(translations)) {
            if (!codes.has(lang.split('_')[0]) || !value.trim()) continue;
            if (key.includes('{#}')) {
                if (!/^[^_]+_(zero|one|two|few|many|other)$/.test(lang))
                    throw new Error('Invalid quantity column: ' + lang + ' ' + key);
            } else if (lang === dict || lang.includes('_')) continue;
            if (fields(value) !== fields(key)) throw new Error('Invalid placeholders: ' + lang + ' ' + key);
            variants[lang] = value;
        }
        messages.set(key, variants);
    }
}
for (const key of requested) {
    if (!messages.has(key)) throw new Error('Missing control message: ' + key);
    const columns = key.includes('{#}') ? [...codes].flatMap(code =>
        new Intl.PluralRules(code).resolvedOptions().pluralCategories.map(form => code + '_' + form)
    ) : languages;
    for (const column of columns) {
        if (!messages.get(key)[column]) throw new Error('Missing ' + column + ' for ' + key);
    }
}
const names = {};
for (const code of codes) {
    const name = new Intl.DisplayNames(code, {type:'language'}).of(code);
    names[code] = name[0].toLocaleUpperCase(code) + name.slice(1);
}
const manifest = JSON.stringify(names, null, 2) + '\n';
await writeFile(new URL('../../src/gramlot/page/languages.json', import.meta.url), manifest);
await writeFile(new URL('../src/languages.json', import.meta.url), manifest);

for (const [name, keys] of Object.entries(modules)) {
    const dictionary = Object.fromEntries([...messages].filter(([key]) => keys.includes(key)));
    await writeFile(new URL(`../src/components/${name}-messages.json`, import.meta.url),
        JSON.stringify(dictionary, null, 2) + '\n');
}
