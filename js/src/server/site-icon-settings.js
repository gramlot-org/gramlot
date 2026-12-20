import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {IconRegistry} from '../icons.js';
import {iconPresetContract, validateIconPreset} from '../icon-presets.js';

export class SiteIconSettings {
    constructor(directory) { this.directory = directory; }
    async read(name) {
        try { return JSON.parse(await readFile(join(this.directory, name + '.json'), 'utf8')); }
        catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    }
    async write(name, value) {
        await mkdir(this.directory, {recursive:true, mode:0o700});
        const tmp = join(this.directory, randomUUID() + '.tmp');
        try {
            await writeFile(tmp, JSON.stringify(value, null, 2) + '\n', {flag:'wx', mode:0o600});
            await rename(tmp, join(this.directory, name + '.json'));
        } finally { await rm(tmp, {force:true}); }
    }
    async bootstrap(initial) {
        const siteIconPresets = {};
        for (const name of iconPresetContract.themes) {
            const preset = await this.read(name);
            if (preset !== null) {
                delete preset.iconHover.size;
                for (const group of ['iconSelected','boxSelected','iconChecked','boxChecked'])
                    preset[group] ??= {...iconPresetContract.defaults[group]};
                preset.box.padding ??= 0;
                for (const group of ['boxHover','boxSelected','boxChecked']) {
                    delete preset[group].radius;
                    delete preset[group].padding;
                }
                siteIconPresets[name] = preset;
            }
        }
        return {siteIcons:await this.read('selection') ?? initial ?? {}, siteIconPresets};
    }
    async saveSelection(selection) {
        if (!selection || Object.keys(selection).sort().join(',') !== 'assets,names,sets')
            throw new TypeError('Invalid site icon selection');
        if (Object.values(selection.assets).some(url => typeof url !== 'string' || /^blob:/i.test(url)))
            throw new TypeError('Site artwork requires a persistent image URL');
        new IconRegistry(selection);
        await this.write('selection', selection);
    }
    async savePreset(theme, preset) {
        validateIconPreset(theme, preset);
        await this.write(theme, preset);
    }
}
