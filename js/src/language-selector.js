/** A request-scoped UI language, independent of the formatting locale. */
import languageNames from './languages.json' with {type:'json'};
export {languageNames};

const preference = 'gramlot.language';

function preferredLanguage(view, sourceLanguage) {
    const requested = new URL(view.location.href).searchParams.get('lang');
    let saved;
    try { saved = view.localStorage.getItem(preference); }
    catch (error) { if (error.name !== 'SecurityError') throw error; }
    return [requested, saved, ...view.navigator.languages, view.navigator.language]
        .filter(Boolean).map(tag => tag.split('-')[0].toLowerCase())
        .find(code => Object.hasOwn(languageNames, code)) ?? sourceLanguage ?? 'en';
}

export function languageSelector(app, view, sourceLanguage) {
    return {
        sourceLanguage,
        current:null,
        mount() {
            const selector = app.languageSelector;
            selector.current ??= preferredLanguage(view, sourceLanguage);
            app.data.setItem('_gramlot.language', selector.current);
            view.document.documentElement.lang = selector.current;
            view.document.documentElement.dir = selector.current === 'ar' ? 'rtl' : 'ltr';
        },
        choose(node) {
            const {code} = node.getAttr('parameters');
            if (!Object.hasOwn(languageNames, code) || code === app.languageSelector.current) return;
            try { view.localStorage.setItem(preference, code); }
            catch (error) { if (!['SecurityError','QuotaExceededError'].includes(error.name)) throw error; }
            const next = new URL(view.location.href);
            next.searchParams.set('lang', code);
            view.location.assign(next.href);
        },
    };
}
