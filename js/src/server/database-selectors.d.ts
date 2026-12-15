import {Page} from './page.js';

export class DbPage extends Page {
    dbSelect(parameters: Record<string, unknown>): Promise<{
        identifier: string;
        caption: string;
        columns?: string[];
        headers?: string[];
        errors?: string;
        rows: Record<string, unknown>[];
    }>;
}
