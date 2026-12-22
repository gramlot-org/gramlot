/** The pilot uses its Code field as a filename within the host's document folder. */
export class Logic {
    documentNewPath(node, {record}) {
        const code = record.getItem('name');
        if (typeof code !== 'string' || !code.trim()) throw new Error('Enter a document code');
        return code + '.xml';
    }
}
