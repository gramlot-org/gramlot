import messages from './upload-messages.json' with {type:'json'};
import {controlMessages} from './control-messages.js';

export const uploadText = controlMessages(messages);

// Status identifiers stay unchanged in the queue.
const states = new Set(['queued', 'preparing', 'uploading', 'completed', 'uncertain', 'cancelled', 'failed']);
export function uploadStatus(document, state) {
    return states.has(state) ? uploadText(document, state) : state;
}

// The queue stores technical diagnostics. Only project a public outcome to the control.
export function uploadFailure(document, state) {
    switch (state) {
        case 'completed': return uploadText(document, 'Upload completed, but the result could not be processed.');
        case 'uncertain': return uploadText(document, 'Upload status is unknown.');
        case 'cancelled': return uploadText(document, 'Upload cancelled.');
        default: return uploadText(document, 'Upload failed.');
    }
}
