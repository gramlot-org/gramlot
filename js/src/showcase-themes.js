import {initialStates} from './theme-states.js';

// One editable recipe per built-in example. The runtime build compiles the
// palettes so opening Settings never requires loading the Ant generator.
function recipe(base, colors, defaults, icons, changes) {
    const states = {};
    for (const [name,fields] of Object.entries(initialStates)) {
        states[name] = {...fields,...changes[name]};
    }
    return {base, branded:true, palette:{algorithm:'ant',...colors}, defaults, icons, states};
}

export const showcaseThemes = {
    Portolano:recipe('Standard',
        {primary:'#1452b8',secondary:'#ffbf16',tertiary:'#007879',light:'#f6faff',dark:'#101c30'},
        {density:0,roundness:1,fontSize:0,motion:true,labelPosition:'beside'},
        {home:'navigation'}, {selected:{background:'secondary',text:'secondary-ink',icon:'secondary-ink'},
            focus:{color:'tertiary',width:3}}),
    Officina:recipe('Blueprint',
        {primary:'#465465',secondary:'#d14b0c',tertiary:'#007c91',light:'#f4f5f6',dark:'#171a1f'},
        {density:-3,roundness:-4,fontSize:0,motion:true,labelPosition:'tooltip'},
        {applications:'columns'}, {hover:{opacity:14,durationIn:60,durationOut:80},focus:{color:'secondary'}}),
    Serra:recipe('Pillow',
        {primary:'#167250',secondary:'#89ab45',tertiary:'#bd5b37',light:'#f6fbf3',dark:'#10231b'},
        {density:3,roundness:4,fontSize:1,motion:true,labelPosition:'below'},
        {favorite:'bookmark'}, {hover:{opacity:12,durationIn:180,durationOut:240},checked:{
            background:'tertiary',text:'tertiary-ink',icon:'tertiary-ink',border:'tertiary'}}),
    Amarena:recipe('Relief',
        {primary:'#ae1850',secondary:'#6d3dbb',tertiary:'#e58636',light:'#fff7f9',dark:'#271421'},
        {density:1,roundness:2,fontSize:0,motion:true,labelPosition:'auto'},
        {bookmark:'favorite'}, {pressed:{opacity:20},selected:{background:'secondary',text:'secondary-ink',icon:'secondary-ink'}}),
    Faro:recipe('High Visibility',
        {primary:'#003d80',secondary:'#ffce19',tertiary:'#9d2600',light:'#ffffff',dark:'#080b10'},
        {density:3,roundness:-2,fontSize:3,motion:false,labelPosition:'beside'},
        {help:'book'}, {focus:{width:4},disabled:{opacity:55},hover:{opacity:18},
            selected:{background:'secondary',text:'secondary-ink',icon:'secondary-ink',border:'primary'}})
};
