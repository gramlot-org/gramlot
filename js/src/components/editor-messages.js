import messages from './editor-messages.json' with {type:'json'};
import {controlMessages} from './control-messages.js';

export const editorText = controlMessages(messages);
