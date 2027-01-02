import {Bag} from '@genrojs/bag';

export default {
    canvasSvg: {examples: [{
        title:'Move a circle on a grid',
        build(pane) {
            const canvas = pane.canvasSvg({height:'240px'});
            const svg = canvas.svg({movable:true,width:640,height:320,viewBox:'0 0 640 320'});
            svg.g({movable:true,moveId:'A',transform:'translate(100 80)'}).circle({r:18,fill:'teal'});
        }
    }]},
    drawingPane: {examples: [{
        title: "Annotate a blank canvas",
        build(pane) {
            pane.dataSetter({destination_path:'.marks',value:new Bag()});
            pane.drawingPane({annotations:'^.marks',height:'250px',aspectRatio:1.6});
        }
    }]},
    qrCode: {examples: [{
        title: 'Edit the link in a QR code',
        build(pane) {
            pane.textbox({value: '^.url', default: 'https://example.org/0123', lbl: 'URL', live: true});
            pane.qrCode({value: '^.url'});
        }
    }]}
};
