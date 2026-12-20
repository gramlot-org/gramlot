import type {GramlotBuilder} from '../builder/gramlot-builder.js';
import type {FramePage} from './frame-page.js';
import {OptionsPane} from './options-pane.js';

export class SettingsPane extends OptionsPane {
    constructor(parent: GramlotBuilder['root'], options: {page: FramePage});
}
