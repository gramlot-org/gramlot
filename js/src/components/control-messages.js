/** Only declared templates are translated. Insert parameters once, after choosing the language. */
export function controlMessages(dictionary) {
    return (document, key, values) => {
        const variants = dictionary[key];
        let language = document?.documentElement.lang || 'en';
        if (!key.includes('{#}')) {
            const template = variants[language] || key;
            return values ? template.replace(/\{([a-zA-Z_]\w*)\}/g, (_, field) => values[field]) : template;
        }
        const {count} = values;
        if (!Number.isSafeInteger(count) || count < 0) throw new TypeError('Invalid control count');
        const form = lang => variants[lang + '_' + new Intl.PluralRules(lang).select(count)];
        let template = form(language);
        if (!template) {
            language = 'en';
            template = form(language) || key;
        }
        return template.replace(/\{(#|[a-zA-Z_]\w*)\}/g, (_, field) =>
            field === '#' ? new Intl.NumberFormat(language, {useGrouping:'always'}).format(count) : values[field]);
    };
}
