import {fromTytx, toTytx} from '@genrojs/tytx';
import {Bag} from '@genrojs/bag';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {randomId} from '../random-id.js';
import {chartTimeLogic} from './chart-timeline.js';
import {chartControls,chartControlState} from './chart-controls.js';
import {chartTypes,chartFixedMeasures} from './chart-types/index.js';

// A type with fixed measures reads them from its roles, in reading order; the others from the selected measures.
const FIXED_MEASURES=Object.fromEntries(chartTypes.map(type=>[type.id,chartFixedMeasures(type)]).filter(([,names])=>names.length));

/** The pane state derived from the configuration Bag `config`, written under `controlState`. */
export function chartPaneState(config) {
    const index=config.getItem('timeIndex'),max=config.getItem('timeMax'),playing=config.getItem('timePlaying');
    config.setItem('controlState.timelineDisplay',config.getItem('timeField')?'flex':'none');
    config.setItem('controlState.previousDisabled',index<=0);
    config.setItem('controlState.playIcon',playing?'pause':'play');
    config.setItem('controlState.playLabel',playing?'Pause':'Play');
    config.setItem('controlState.framesEmpty',max===0);
    config.setItem('controlState.snapshotDisplay',config.getItem('timeSnapshotLabel')?'':'none');
}

const paneLogic=new WeakMap();
/** The Logic group of the chart panes of one page; each method reads the configuration at the node's datapath. */
function chartPaneLogic(binding) {
    if(!paneLogic.has(binding)) {
        const group=`chart_pane_${randomId()}`;
        class Logic {
            valueFields({options,roles,type}) {
                const fixed=FIXED_MEASURES[type] ?? null;
                return fixed ? fixed.map(name=>roles.getItem(name) || '').filter(Boolean).join(',')
                    : options.getNodes().filter(n=>n.getValue().getItem('selected')).map(n=>n.label).join(',');
            }
            timeInterval({playing,speed}) { return playing ? speed : 0; }
            timeAtEnd({index,max}) { return index >= max; }
            paneState(node) { chartPaneState(node.getRelativeData('.')); }
            controlState(node) { chartControlState(node.getRelativeData('.')); }
            toggleSettings(node) { node.setRelativeData('.drawer',node.getRelativeData('.drawer') === 'close' ? true : 'close'); }
            pause(node) { node.setRelativeData('.timePlaying',false); }
            previous(node) {
                node.setRelativeData('.timePlaying',false);
                node.setRelativeData('.timeIndex',Math.max(0,node.getRelativeData('.timeIndex')-1));
            }
            play(node) {
                if(!node.getRelativeData('.timePlaying') && node.getRelativeData('.timeIndex') >= node.getRelativeData('.timeMax'))
                    node.setRelativeData('.timeIndex',0);
                node.setRelativeData('.timePlaying',!node.getRelativeData('.timePlaying'));
            }
            stop(node) { node.setRelativeData('.timePlaying',false); node.setRelativeData('.timeIndex',0); }
            next(node) {
                node.setRelativeData('.timePlaying',false);
                node.setRelativeData('.timeIndex',Math.min(node.getRelativeData('.timeMax'),node.getRelativeData('.timeIndex')+1));
            }
        }
        binding.logicRegistry.register(Logic,{group,resource:'gramlot:charts'});
        paneLogic.set(binding,group);
    }
    return paneLogic.get(binding);
}

/** One shared Source composition for Python and JavaScript callers. */
export const ChartPane = defineComponent({
    examples:[{
        title: "Configure a weekly chart",
        build(pane) {
            const records = [{week:'Week 1',visits:32,orders:7}, {week:'Week 2',visits:48,orders:11}, {week:'Week 3',visits:41,orders:9}];
            for (const [index,record] of records.entries()) {
                for (const [field,value] of Object.entries(record)) {
                    pane.dataSetter({destination_path:'.rows.r'+index+'.'+field, value});
                }
            }
            pane.dataSetter({destination_path:'.settings.chartType',value:'bar'});
            pane.dataSetter({destination_path:'.settings.captionField',value:'week'});
            pane.dataSetter({destination_path:'.settings.seriesOptions.visits.selected',value:true});
            pane.chartPane({storepath:'.rows',rowMode:'values',configpath:'.settings',height:'300px'});
        }
    }],
    name:'chartPane',tag:'gramlot-chart-pane',base:Container,sourceContext:true,subTags:'*',
    parameters:{configDefaults:{dtype:'X',nullable:true},storepath:{dtype:'T'},configpath:{dtype:'T'},rowMode:{dtype:'T',default:'attributes'},gridId:{dtype:'T',nullable:true}},
    implementation:Base => class extends Base {
        #context; #built=false;
        constructor() {
            super();
            const style=this.ownerDocument.createElement('style');
            style.textContent=':host{height:100%;min-height:0}.control-box{height:100%;min-height:0}';
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context=context; }
        connectedCallback() {
            if(this.#built)return;
            const node=this.#context.sourceNode;
            if(node.value !== null && node.value.getNode('frame'))return;
            const storepath=node.absDatapath(this.parameters.storepath);
            const configpath=node.absDatapath(this.parameters.configpath);
            let configuration=node.getRelativeData(configpath);
            if (configuration == null) {
                configuration=new Bag(); node.setRelativeData(configpath,configuration);
            }
            const initial=this.parameters.configDefaults;
            if (initial != null) {
                if (!(initial instanceof Bag)) throw new TypeError('configDefaults requires a Bag');
                const values=fromTytx(toTytx(initial));
                for (const entry of values.getNodes()) if (!configuration.getNode(entry.label))
                    configuration.setItem(entry.label,entry.getValue());
            }
            if(!(configuration instanceof Bag))throw new TypeError('chartPane requires a configuration Bag');
            const defaults={mapLabelMode:'value',mapBarScale:'zero',selectedTerritory:'',timeField:'',timeEmpty:'previous',timeSnapshotLabel:'',timeStep:'auto',timeUnit:'month',timeHasClock:false,timeIndex:0,timeMax:0,timeAtEnd:true,timeValue:null,timeLabel:'',timePlaying:false,timeSpeed:0.8,engine:'echarts',chartType:'bar',captionField:'',secondCaptionField:'',geometryField:'',mapValueField:'',mapLabelField:'',geoJSON:null,drawer:'close'};
            for(const [key,value] of Object.entries(defaults))if(!configuration.getNode(key))configuration.setItem(key,value);
            if(!configuration.getNode('seriesOptions'))configuration.setItem('seriesOptions',new Bag());
            if(!configuration.getNode('engineOptions'))configuration.setItem('engineOptions',new Bag());
            if(!configuration.getNode('measureRoles'))configuration.setItem('measureRoles',new Bag());
            if(!(configuration.getItem('seriesOptions') instanceof Bag))throw new TypeError('seriesOptions must be a Bag');
            const logic=chartPaneLogic(node.rootBuilder.binding);
            chartPaneState(configuration);
            chartControlState(configuration);
            const fragment=new node.builder.source.constructor(null,node.builder);
            const frame=node.builder.wrapSource(fragment).framePane({node_label:'frame',height:'100%'});
            frame.dataFormula({result_path:`${configpath}.valueFields`,func:`${logic}.valueFields`,
                options:`^${configpath}.seriesOptions`,roles:`^${configpath}.measureRoles`,type:`^${configpath}.chartType`,_onBuilt:true});
            const toolbar=frame.top.contentPane({datapath:configpath,display:'flex',justify_content:'flex-end',align_items:'center',padding:'2px 6px'});
            // The derived state of the pane and of its controls follows the configuration.
            toolbar.dataController({func:`${logic}.paneState`,timeField:'^.timeField',timeIndex:'^.timeIndex',
                timeMax:'^.timeMax',timePlaying:'^.timePlaying',timeSnapshotLabel:'^.timeSnapshotLabel'});
            toolbar.dataController({func:`${logic}.controlState`,engine:'^.engine',chartType:'^.chartType',timeField:'^.timeField',timeHasClock:'^.timeHasClock'});
            toolbar.button({icon:'settings',aria_label:'Chart settings',title:'Chart settings',action:`${logic}.toggleSettings`});
            const prefix=node.getAttr('id') ?? `chart-${randomId()}`;
            const layout=frame.center.borderContainer({id:`${prefix}-layout`,height:'100%'});
            const config=layout.contentPane({region:'right',width:'260px',drawer:`^${configpath}.drawer`,
                drawer_style:'display:none',detachable:true,title:'Chart configuration',padding:'8px',
                border_left:'var(--gramlot-border-width,1px) solid var(--gramlot-border)',background:'var(--gramlot-surface)',
                overflow:'auto',display:'grid',gap:'var(--gramlot-space-1,4px)',align_content:'start'});
            const attrs={id:`${prefix}-view`,configpath,storepath,rowMode:this.parameters.rowMode};
            for(const key of ['mapLabelMode','mapBarScale','selectedTerritory','timeEmpty','timeField','timeValue','timeStep','engine','mapValueField','mapLabelField','geoJSON','geometryField','chartType','captionField','secondCaptionField','valueFields','seriesOptions','engineOptions'])attrs[key]=`^${configpath}.${key==='timeStep'?'timeUnit':key}`;
            if(this.parameters.gridId)attrs.gridId=this.parameters.gridId;
            layout.contentPane({region:'center',min_width:'0'}).chartView(attrs);
            chartControls(config,{configpath,storepath,rowMode:this.parameters.rowMode,prefix});
            frame.dataFormula({result_path:`${configpath}.timeInterval`,func:`${logic}.timeInterval`,playing:`^${configpath}.timePlaying`,speed:`^${configpath}.timeSpeed`,_onBuilt:true});
            frame.dataController({func:chartTimeLogic(node.rootBuilder.binding),configpath,_timing:`^${configpath}.timeInterval`});
            frame.dataFormula({result_path:`${configpath}.timeAtEnd`,func:`${logic}.timeAtEnd`,index:`^${configpath}.timeIndex`,max:`^${configpath}.timeMax`,_onBuilt:true});
            const timeline=frame.bottom.contentPane({datapath:configpath,display:`^${configpath}.controlState.timelineDisplay`,align_items:'center',flex_wrap:'wrap',gap:'10px',padding:'8px 12px',role:'toolbar',aria_label:'Playback controls',
                background:'var(--gramlot-surface-subtle)',border_top:'var(--gramlot-border-width,1px) solid var(--gramlot-border)'});
            const transport=timeline.div({display:'flex',align_items:'center',gap:'2px',flex_shrink:'0'});
            transport.button({icon:'previous',aria_label:'Previous period',title:'Previous period',id:`${prefix}-time-previous`,
                disabled:`^${configpath}.controlState.previousDisabled`,action:`${logic}.previous`});
            transport.button({icon:`^${configpath}.controlState.playIcon`,
                aria_label:`^${configpath}.controlState.playLabel`,title:`^${configpath}.controlState.playLabel`,aria_pressed:`^${configpath}.timePlaying`,id:`${prefix}-time-play`,disabled:`^${configpath}.controlState.framesEmpty`,
                action:`${logic}.play`});
            transport.button({icon:'stop',aria_label:'Stop',title:'Stop and return to the beginning',id:`${prefix}-time-stop`,
                disabled:`^${configpath}.controlState.framesEmpty`,action:`${logic}.stop`});
            transport.button({icon:'next',aria_label:'Next period',title:'Next period',id:`${prefix}-time-next`,
                disabled:`^${configpath}.timeAtEnd`,action:`${logic}.next`});
            const scrubber=timeline.div({flex:'1',min_width:'120px'});
            scrubber.horizontalSlider({width:'100%',id:`${prefix}-time-slider`,aria_label:'Temporal snapshot',value:`^${configpath}.timeIndex`,min:0,max:`^${configpath}.timeMax`,step:1,live:true,flex:'1',
                connect_oninput:`${logic}.pause`});
            const dates=timeline.div({display:'grid',gap:'2px',white_space:'nowrap',text_align:'right',font_size:'12px',font_variant_numeric:'tabular-nums'});
            dates.span(`^${configpath}.timeLabel`,{id:`${prefix}-time-label`,font_weight:'600'});
            dates.small(`^${configpath}.timeSnapshotLabel`,{id:`${prefix}-snapshot-label`,color:'var(--gramlot-text-secondary)',display:`^${configpath}.controlState.snapshotDisplay`});

            const app=node.rootBuilder.binding.gramlot;
            const source=app.src.prepareSource(fragment);
            app.src.renderer.validateCandidate(source);
            this.#built=true;
            node.setValue(source);
        }
    }
});
