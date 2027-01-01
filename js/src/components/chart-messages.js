import messages from './chart-messages.json' with {type:'json'};
import {controlMessages} from './control-messages.js';

// The chart role 'Close' denotes a price, not the command that dismisses the dialog.
const labels = {...messages, Close:messages['Closing price']};
const translate = controlMessages(labels);

/** Only descriptor text is looked up. Field codes are template arguments, never keys. */
export function chartMessages(doc) {
    return (key, values) => Object.hasOwn(labels, key) ? translate(doc, key, values) : key;
}
