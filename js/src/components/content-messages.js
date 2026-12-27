import messages from './content-messages.json' with {type:'json'};
import {controlMessages} from './control-messages.js';

export const contentText = controlMessages(messages);
