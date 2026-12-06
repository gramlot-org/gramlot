/**
 * One Source node's subscription to the changes of a Data path of another page (`dataSubscriber`): the
 * parent page (`parent`), one child page (`iframe`, `pageId`) or all the child pages (`iframe: '*'`).
 * The changes go one way: from the other page to the local path of this page.
 */
export class DataSubscriber {
    constructor(binding) {
        this.binding = binding;
        this.release = null;
    }

    register() {
        const {runtime, node} = this.binding;
        this.unregister();
        this.release = runtime.gramlot._frames.subscriptions.subscribe({
            localPath: node.absDatapath(node.pathAttribute('local_path')),
            remotePath: node.getAttr('remote_path'),
            parent: node.getAttr('parent') ?? false,
            iframe: node.getAttr('iframe') ?? undefined,
            pageId: node.getAttr('pageId') ?? undefined,
        });
    }

    unregister() {
        this.release?.();
        this.release = null;
    }
}
