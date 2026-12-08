/**
 * The random id of the browser runtime.
 *
 * @module
 */

/**
 * 16 random bytes as 32 lowercase hex characters for local runtime identifiers. Page IDs use Toolbox.
 * `getRandomValues`, unlike `randomUUID`, exists outside secure contexts too.
 */
export function randomId() {
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),
        byte => byte.toString(16).padStart(2, '0')).join('');
}
