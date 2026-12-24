import type {Bag, BagNode} from '@genrojs/bag';
import type {SourceBagNode} from '@genrojs/builders';
import type {EditingSession} from './editing-session.js';

export declare const NEWRECORD: '*newrecord*';
export declare const NORECORD: '*norecord*';
export declare const LOADITEM: '*loaditem*';
export declare const DISMISS: '*dismiss*';
export declare const HANDLERS: readonly ['memory', 'document', 'record', 'rpc'];
export declare const STORE_TYPES: readonly ['Item', 'Collection'];

export interface RpcStoreMethods {
    loadMethod: string;
    saveMethod: string;
    deleteMethod: string;
}

export type FormStoreOptions = ({handler: 'memory' | 'document' | 'record'} |
    ({handler: 'rpc'; table?: never; parentStore: string} & RpcStoreMethods)) & {
    messages?: {inserted: string; saved: string; deleted: string};
    table?: string;
    startKey?: string | number;
    parentStore?: string | null;
    locationpath?: string | null;
    identifier?: string;
    newPath?: string | null;
};
export interface FormStoreRecord { value: Bag; attr: Record<string, unknown>; }

/** Legacy gnr.formstores.Base: the form lifecycle over one handler. */
export class FormStore {
    constructor(gramlot: unknown, node: SourceBagNode, options: FormStoreOptions);
    readonly node: SourceBagNode;
    readonly handler: 'memory' | 'document' | 'record' | 'rpc';
    opStatus: null | 'saving' | 'deleting';
    readonly disposed: boolean;
    readonly session: EditingSession;
    readonly locked: boolean;
    setLocked(value: boolean | 'toggle'): boolean;
    isDisabled(): boolean;
    readonly saveError: string | null;
    readonly status: 'ok' | 'pending' | 'error' | 'changed' | 'noItem' | 'readOnly';
    requestLoad(destPkey: string | number, closingWindow?: boolean, saveBeforeMove?: boolean): Promise<boolean>;
    getCurrentPkey(): string | number | null;
    getControllerData(path: string): unknown;
    isNewRecord(): boolean;
    load(options?: {destPkey?: string | number; discardChanges?: boolean}): Promise<boolean>;
    goToRecord(pkey: string | number): Promise<boolean>;
    newrecord(): Promise<boolean>;
    norecord(): Promise<boolean>;
    reload(): Promise<boolean>;
    save(): Promise<boolean>;
    deleteItem(): Promise<boolean>;
    dismiss(): Promise<boolean>;
    discardChanges(): Promise<boolean>;
    navigationEvent(command: 'first' | 'prev' | 'next' | 'last' | 'dismiss'): Promise<boolean>;
    dispose(): void;
}
/** Legacy gnr.formstores.Item. */
export class ItemFormStore extends FormStore {}
/** Legacy gnr.formstores.Collection. */
export class CollectionFormStore extends FormStore {
    loadedIndex: number;
    deleteSelection(labels: string[]): Promise<boolean>;
    rowBagNodeByIdentifier(pkey: string | number): BagNode | null;
    pkeyOfLabel(label: string): string | number;
    viewPkeys(): (string | number)[];
}
export function formStoreOf(node: SourceBagNode): FormStore;
/** Named Logic of the form store. */
export class FormStoreLogic {
    formStoreMount(node: SourceBagNode, options: Omit<FormStoreOptions, 'messages'> & {storeType: 'Item' | 'Collection'; insertedMessage: string; savedMessage: string; deletedMessage: string}): Promise<boolean>;
    formStoreEditRow(node: SourceBagNode, event: Event): Promise<boolean> | null;
    formStoreLock(node: SourceBagNode): boolean;
    formStoreSelected(node: SourceBagNode, payload: {selectedId: string | null}): Promise<boolean | undefined>;
    formStoreBeforeClose(node: SourceBagNode): Promise<boolean>;
    formStoreSave(node: SourceBagNode, options?: {button_shift?: boolean}): Promise<boolean>;
    formStoreDelete(node: SourceBagNode): Promise<boolean>;
    formStoreAdd(node: SourceBagNode): Promise<boolean>;
    formStoreRevert(node: SourceBagNode): Promise<boolean>;
    formStoreDiscard(node: SourceBagNode): Promise<boolean>;
    formStoreDismiss(node: SourceBagNode): Promise<boolean>;
    formStoreNavigation(node: SourceBagNode, options: {command: 'first' | 'prev' | 'next' | 'last' | 'dismiss'; button_shift?: boolean}): Promise<boolean> | false;
}
