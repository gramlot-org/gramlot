import messages from './grid-messages.json' with {type:'json'};
import {controlMessages} from './control-messages.js';

export const gridText = controlMessages(messages);
