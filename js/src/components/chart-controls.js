import {chartEngines,chartCapabilities} from './chart-engines/index.js';
import {chartTypes,chartRoles,chartFixedMeasures} from './chart-types/index.js';

// Column sections follow the syntax of the types; geoJSON and mapBarScale are the non-column sections they declare.
const DECLARES={
    category:type=>chartRoles(type,'captionField').length>0,
    secondDimension:type=>chartRoles(type,'secondCaptionField').length>0,
    geometry:type=>chartRoles(type,'geometryField').length>0,
    mapMeasure:type=>chartRoles(type,'mapValueField').length>0,
    measures:type=>chartRoles(type,'valueFields').some(role=>role.count==='many'),
    geoJSON:type=>type.controls.includes('geoJSON'),
    mapBarScale:type=>type.controls.includes('mapBarScale')
};
// The types of each section, by section name.
const SECTION_TYPES=Object.fromEntries(Object.entries(DECLARES).map(([name,declares])=>[name,chartTypes.filter(declares).map(type=>type.id)]));
// One select per fixed measure role (value, open … close, min … max), shared by the types that declare it.
const FIXED_ROLES=new Map();
for(const type of chartTypes)for(const name of chartFixedMeasures(type)) {
    if(!FIXED_ROLES.has(name))FIXED_ROLES.set(name,{role:chartRoles(type,'valueFields').find(role=>role.name===name),types:[]});
    FIXED_ROLES.get(name).types.push(type.id);
}
// The engines that draw each chart type, by type.
const TYPE_ENGINES=Object.fromEntries(chartTypes.map(type=>[type.id,Object.entries(chartEngines).filter(([,Adapter])=>chartCapabilities(Adapter).includes(type.id)).map(([name])=>name)]));

/**
 * The control state derived from the configuration Bag `config`, written under `controlState`: the
 * disabled engines, chart types and clock periods, and the display of the sections.
 */
export function chartControlState(config) {
    const engine=config.getItem('engine'),chartType=config.getItem('chartType');
    config.setItem('controlState.uplotDisplay',engine==='uplot'?'grid':'none');
    config.setItem('controlState.clockDisabled',!config.getItem('timeHasClock'));
    config.setItem('controlState.timingDisplay',config.getItem('timeField')?'grid':'none');
    for(const [type,engines] of Object.entries(TYPE_ENGINES))config.setItem(`controlState.type_${type}Disabled`,!engines.includes(engine));
    for(const [name,Adapter] of Object.entries(chartEngines))config.setItem(`controlState.engine_${name}Disabled`,!chartCapabilities(Adapter).includes(chartType));
    for(const [name,types] of Object.entries(SECTION_TYPES))config.setItem(`controlState.section_${name}`,types.includes(chartType)?'grid':'none');
    for(const [name,{types}] of FIXED_ROLES)config.setItem(`controlState.role_${name}`,types.includes(chartType)?'grid':'none');
}

/** Standard Source sections, reused by the type descriptors. No chart state lives here. */
export function chartControls(config, {configpath,storepath,rowMode,prefix}) {
    const refs={};
    function select(parent,label,key,choices,reference,id=`${prefix}-${key}`) {
        parent.html_label(label,{for:id});
        const attrs={id,value:`^${configpath}.${key}`};
        if(reference) { attrs.nodeId=`${prefix}_${reference}`;refs[reference]=attrs.nodeId; }
        const control=parent.select(attrs);
        for(const [value,caption] of choices) {
            const attrs={value};
            if(key==='timeStep'&&['minute','hour'].includes(value)){
                attrs.disabled=`^${configpath}.controlState.clockDisabled`;
            } else if(key==='chartType') {
                attrs.disabled=`^${configpath}.controlState.type_${value}Disabled`;
                attrs.hidden=attrs.disabled;
            } else if(key==='engine') {
                attrs.disabled=`^${configpath}.controlState.engine_${value}Disabled`;
                attrs.hidden=attrs.disabled;
            }
            control.option(caption,attrs);
        }
        return control;
    }
    const columns=[['','No columns']];
    select(config,'Engine','engine',Object.entries(chartEngines).map(([id,Adapter])=>[id,Adapter.label]));
    select(config,'Chart type','chartType',chartTypes.map(type=>[type.id,type.label]));
    const advanced=config.details({display:`^${configpath}.controlState.uplotDisplay`,datapath:`${configpath}.engineOptions`});
    advanced.summary('uPlot options');
    const scales=advanced.formlet({columns:1});
    scales.filteringSelect({lbl:'X scale',value:'^.xScale',values:'linear:Linear,ordinal:Ordinal,log:Logarithmic',validate_select:true});
    scales.filteringSelect({lbl:'Left scale',value:'^.leftScale',values:'linear:Linear,log:Logarithmic,asinh:Asinh',validate_select:true});
    scales.filteringSelect({lbl:'Right scale',value:'^.rightScale',values:'linear:Linear,log:Logarithmic,asinh:Asinh',validate_select:true});
    scales.textbox({lbl:'Time zone',value:'^.timeZone'});
    scales.textbox({lbl:'Cursor group',value:'^.syncKey'});
    scales.numberTextBox({lbl:'Focus distance (px)',value:'^.focusProximity',min:0});
    const styleGrid=advanced.grid({storepath:`${configpath}.seriesOptions`,rowMode:'values',height:'120px',
        filter:{value:'^true',columns:['selected'],dtype:'T'}});
    const styleColumns=styleGrid.struct();
    styleColumns.column({field:'caption',name:'Measure',width:'36%'});
    styleColumns.column({field:'path',name:'Line',width:'40%',edit:{tag:'filteringSelect',
        values:'linear:Linear,stepped:Stepped,spline:Spline',validate_select:true}});
    styleColumns.column({field:'width',name:'Width',width:'24%',edit:{tag:'numberTextBox',min:0}});
    const animation=config.details({id:`${prefix}-animation`});
    animation.summary('Temporal animation');
    const animationControls=animation.div({display:'grid',gap:'4px'});
    select(animationControls,'Date field','timeField',[['','Off']],'timeFieldId');
    const timing=animationControls.div({display:`^${configpath}.controlState.timingDisplay`,gap:'4px'});
    select(timing,'Period','timeStep',[['auto','Automatic'],['minute','Minute'],['hour','Hour'],['day','Day'],['week','Week · Mon–Sun'],['month','Month'],['year','Year']]);
    select(timing,'Empty periods','timeEmpty',[['previous','Keep previous snapshot'],['empty','Show empty']]);
    const resolved=timing.div();
    resolved.span('Current period (UTC): ');resolved.span(`^${configpath}.timeUnit`);
    timing.html_label('Seconds per frame',{for:`${prefix}-time-speed`});
    timing.numberTextBox({id:`${prefix}-time-speed`,value:`^${configpath}.timeSpeed`,min:0.1,max:10});
    config.chartTimeline({storepath,rowMode,configpath,timeField:`^${configpath}.timeField`,timeStep:`^${configpath}.timeStep`,timeIndex:`^${configpath}.timeIndex`});
    const sections={
        category(parent) { select(parent,'Category / territory field','captionField',columns,'categoryId'); },
        geoJSON(parent) {
            parent.chartGeoJSON({value:`^${configpath}.geoJSON`});
            parent.div('Link the category / territory field to GeoJSON properties.name.',{style:'font-size:var(--gramlot-sys-typescale-body-small-size,12px)'});
        },
        mapMeasure(parent) {
            select(parent,'Map measure','mapValueField',[['','No measures']],'mapMeasureId');
            select(parent,'Map label field','mapLabelField',columns,'mapLabelId');
            select(parent,'Map labels','mapLabelMode',[['none','None'],['name','Names'],['value','Values'],['nameValue','Names and values']]);
            parent.div('Calculated measures must be supplied as store columns.',{style:'font-size:var(--gramlot-sys-typescale-body-small-size,12px)'});
        },
        mapBarScale(parent) {
            select(parent,'Height scale','mapBarScale',[['zero','From zero'],['extent','Data range']]);
            parent.div('Selected measures share one height scale. Data range truncates the baseline; tooltip values are unchanged.',{style:'font-size:var(--gramlot-sys-typescale-body-small-size,12px)'});
        },
        secondDimension(parent) { select(parent,'Second dimension','secondCaptionField',columns,'secondCategoryId'); },
        geometry(parent) { select(parent,'Coordinate field','geometryField',columns,'geometryId'); },
        measures(parent) {
            const menu=parent.menu({presentation:'bar',aria_label:'Measures toolbar'})
                .menuline({caption:'Measures',aria_label:'Choose measures'}).menu({nodeId:`${prefix}_measureMenuId`});
            refs.measureMenuId=`${prefix}_measureMenuId`;
            menu.menuline({caption:'No measures',disabled:true});
            const grid=parent.grid({id:`${prefix}-measures`,storepath:`${configpath}.seriesOptions`,rowMode:'values',height:'120px',
                filter:{value:'^true',columns:['selected'],dtype:'T'}});
            const columns=grid.struct();
            columns.column({field:'caption',name:'Measure',width:'40%'});
            columns.column({field:'color',name:'Color',width:'30%',edit:{tag:'colorpicker'}});
            columns.column({field:'axis',name:'Axis',width:'30%',edit:{tag:'filteringSelect',values:'left:Left,right:Right',validate_select:true}});
        }
    };
    for(const [name,compose] of Object.entries(sections)) {
        const section=config.div({display:`^${configpath}.controlState.section_${name}`,gap:'4px'});
        compose(section);
    }
    const measureRoleIds=[];
    for(const [name,{role}] of FIXED_ROLES) {
        const section=config.div({display:`^${configpath}.controlState.role_${name}`,gap:'4px'});
        select(section,role.caption,`measureRoles.${name}`,[['','Choose a column']],`measureRole_${name}`,`${prefix}-role-${name}`);
        measureRoleIds.push(refs[`measureRole_${name}`]);
        delete refs[`measureRole_${name}`];
    }
    config.chartFields({engine:`^${configpath}.engine`,storepath,rowMode,configpath,measureRoleIds:measureRoleIds.join(','),...refs});
}
