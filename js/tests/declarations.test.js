import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('TypeScript consumers can use IDE, IndexPage, resolver and renderer runtime contracts', () => {
    const fixture = fileURLToPath(new URL('./fixtures/types/review-contracts.mts', import.meta.url));
    const compiler = fileURLToPath(new URL('../node_modules/typescript/bin/tsc', import.meta.url));
    execFileSync(process.execPath, [compiler, '--ignoreConfig', '--noEmit', '--strict',
        '--target', 'ES2022', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', fixture],
        {stdio:'inherit'});
});
