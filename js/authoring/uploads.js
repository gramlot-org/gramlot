import {Bag} from '@genrojs/bag';

export default {
    attachmentManager: {examples: [{
        title: "Inspect an attachment panel before selecting a record",
        build(pane) {
            pane.dataSetter({destination_path:'.queue',value:new Bag()});
            pane.attachmentManager({storepath:'.queue',contextPath:'.record',operation:'receive',ready:false,
                listMethod:'list_attachments',readMethod:'read_attachment',removeMethod:'remove_attachment'});
        }
    }]},
    imageUploader: {examples: [{
        title: "Pick and crop an image",
        build(pane) {
            pane.imageUploader({value:'^.image',storepath:'.queue',cropWidth:240,cropHeight:180,outputWidth:320,outputHeight:240});
        }
    }]},
    uploader: {examples: [{
        title: "Queue a file locally",
        build(pane) {
            pane.dataSetter({destination_path:'.queue',value:new Bag()});
            pane.uploader({storepath:'.queue',operation:'receive',autoUpload:false,manualUpload:false,
                caption:'Choose a sample file'});
        }
    }]}
};
