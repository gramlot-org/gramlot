export default {
    audioAnalyser: {examples: [{
        title: "Start microphone analysis",
        build(pane) {
            pane.checkbox({value:'^.running',default:false,label:'Analyze microphone'});
            pane.audioAnalyser({running:'^.running',status:'^.status',error:'^.error',height:'100px'});
            pane.p('^.status');
            pane.p('^.error');
        }
    }]}
};
