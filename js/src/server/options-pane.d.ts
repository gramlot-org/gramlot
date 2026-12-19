import type {GramlotBuilder} from '../builder/gramlot-builder.js';

type Pane = GramlotBuilder['root'];
export class OptionsPane {
    constructor(parent: Pane, options: {datapath: string; title: string; height?: string});
    section(path: string, title: string): Pane;
}
