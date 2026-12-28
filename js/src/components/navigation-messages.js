import messages from './navigation-messages.json' with {type:'json'};
import {controlMessages} from './control-messages.js';

export const navigationText = controlMessages(messages);
