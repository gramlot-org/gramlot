import {Page} from './page-base.js';

/** Serve native dbSelect and dbComboBox from the selector service configured by the host. */
export class DatabaseSelectors extends Page {
    dbSelect(parameters) {
        if (Object.hasOwn(parameters, 'where')) {
            throw new Error('SQL predicates belong in a dedicated server endpoint');
        }
        return this.database.select(parameters);
    }
}

DatabaseSelectors.registerEndpoint('dbSelect');
