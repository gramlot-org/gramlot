import type {Bag} from '@genrojs/bag';
import {Page} from './page.js';

export class DbPage extends Page {
    _getRecord(parameters: {table:string; pkey:string | number; columns:string[]}): Promise<Bag>;
    _saveRecord(parameters: {table:string; pkey:string | number; data:Bag}): Promise<{pkey:string | number}>;
    _deleteRecord(parameters: {table:string; pkey:string | number}): Promise<{deleted:number}>;
    _deleteSelection(parameters: {table:string; pkeys:(string | number)[]}): Promise<{deleted:number}>;
    dbSelect(parameters: Record<string, unknown>): Promise<{
        identifier: string;
        caption: string;
        columns?: string[];
        headers?: string[];
        errors?: string;
        rows: Record<string, unknown>[];
    }>;
}
