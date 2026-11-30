import {Page} from './page.js';

export class DatabaseSelectors extends Page {
    database: {select(parameters: Record<string, unknown>): unknown};
    dbSelect(parameters: Record<string, unknown>): unknown;
}
