import {showcaseThemes} from './showcase-themes.js';
import {paletteStyles, showcaseStyles, themeTokens} from './index-page-styles.js';
import phosphor from '../themes/gramlot-index/phosphor/names.json' with {type:'json'};

const preset = (name, appearance, density, {weight=0, roundness=0, elevation=0, transparency=0,
    contrast=0, saturation=0, borders=2} = {}) => ({name, values:{
    appearance, density, 'styling.weight':weight, 'styling.iconWeight':weight, 'styling.roundness':roundness,
    'styling.elevation':elevation, 'styling.transparency':transparency,
    'styling.contrast':contrast, 'styling.saturation':saturation, 'styling.borders':borders,
}});
const factoryPresets = [
    preset('Standard', 'base', 0),
    preset('Soft', 'tonal', 0),
    preset('Flat', 'tonal', -1, {roundness:-3, elevation:-4, borders:0, saturation:-1}),
    preset('Blueprint', 'outlined', -3, {roundness:-4, elevation:-4, contrast:3, borders:2, saturation:2}),
    preset('Pillow', 'tonal', 4, {roundness:4, weight:1, elevation:1, borders:0, saturation:3}),
    preset('Relief', 'elevated', 2, {roundness:1, weight:1, elevation:4, borders:1, transparency:2}),
    preset('Elegant', 'outlined', 1, {roundness:2, weight:-2, elevation:-3, borders:1, saturation:-2, transparency:3}),
    preset('High Visibility', 'base', 3, {weight:4, roundness:-2, elevation:-4, borders:3, contrast:4, saturation:4, transparency:-4}),
    preset('Monochrome', 'outlined', -2, {roundness:-4, weight:2, elevation:-4, contrast:4, saturation:-4}),
];

// The first icon step inherits the theme's size, padding or radius.
export const geometry = {bevel:[-100,100],iconSize:[9,48],iconBoxPadding:[-1,16],iconBoxRadius:[-1,32]};
export const geometryDefaults = {bevel:0,iconSize:9,iconBoxPadding:-1,iconBoxRadius:-1};
export const adjustments = {roundness:'styling.roundness', density:'density', fontSize:'fontSize',
    palette:'palette', motion:'motion', labelPosition:'labelPosition',
    bevel:'bevel', iconSize:'iconSize', iconBoxPadding:'iconBoxPadding', iconBoxRadius:'iconBoxRadius'};
const ranges = {...geometry,roundness:[-4,4], density:[-4,4], fontSize:[-4,4]};
const palettes = Object.keys(paletteStyles);
const options = names => names.map(name => name + ':' + name).join(',');

export function baseThemes() {
    return new Map(factoryPresets.map(({name,values}) => [name, {
        name, values:{...values, ...geometryDefaults, palette:'default', motion:true, fontSize:0, labelPosition:'tooltip'}, ranges, palettes, css:'', icons:{}
    }]));
}

export function catalogue(extra) {
    const themes = baseThemes();
    const examples = Object.entries(showcaseThemes).map(([name,recipe]) =>
        [name, {...recipe, css:showcaseStyles[name]}]);
    for (const [name, definition] of [...examples,...Object.entries(extra)]) {
        const {base, css, branded, icons = {}, defaults = {}, min = {}, max = {}} = definition;
        const recipe = factoryPresets.find(item => item.name === base);
        if (!recipe || !name.trim() || /[:,\n]/.test(name) || themes.has(name) ||
            typeof css !== 'string' || typeof branded !== 'boolean') throw new TypeError('Invalid application theme: '+name);
        const theme = {...themes.get(base), name, css, icons, ranges:{}, palettes:branded ? [] : palettes,
            values:{...themes.get(base).values}};
        for (const [key,[low,high]] of Object.entries(ranges)) {
            const start = min[key] ?? low, end = max[key] ?? high;
            if (!Number.isInteger(start) || !Number.isInteger(end) || start < low || end > high || start > end)
                throw new RangeError('Invalid theme range: '+key);
            theme.ranges[key] = [start,end];
        }
        for (const [key,value] of Object.entries(defaults)) {
            if (!allowed(theme,key,value)) throw new TypeError('Invalid theme default: '+key);
            theme.values[adjustments[key]] = value;
        }
        for (const key of Object.keys(ranges)) if (!allowed(theme,key,theme.values[adjustments[key]]))
            throw new RangeError('Theme default outside range: '+key);
        for (const [key,value] of Object.entries(icons)) {
            if (!Object.hasOwn(phosphor,key) || (value !== null && !Object.hasOwn(phosphor,value)))
                throw new TypeError('Invalid Phosphor icon: '+key);
        }
        themes.set(name,theme);
    }
    return themes;
}

export function allowed(theme,key,value) {
    if (key === 'palette') return theme.palettes.includes(value);
    if (key === 'labelPosition') return ['auto','beside','below','tooltip'].includes(value);
    if (key === 'motion') return typeof value === 'boolean';
    if (!Object.hasOwn(ranges,key) || !Number.isInteger(value)) return false;
    const [min,max] = theme.ranges[key];
    return value >= min && value <= max;
}

export function panel(themes,current) {
    const theme = themes.get(current.baseTheme);
    const fields = {name:theme.name, names:options([...themes.keys()]),
        'locked.palette':!theme.palettes.length, 'locked.motion':false};
    for (const [key,path] of Object.entries(adjustments)) fields[key] = current[path];
    for (const [key,[min,max]] of Object.entries(theme.ranges)) {
        fields['min.'+key] = min;
        fields['max.'+key] = max;
        fields['locked.'+key] = min === max;
    }
    for (const key of Object.keys(geometry)) {
        const value = current[key];
        fields['reading.'+key] = key === 'bevel' ? value+'%' : value === geometryDefaults[key] ? 'Auto' : value+'px';
    }
    return fields;
}

const noMotion = [...themeTokens.matchAll(/(--gramlot-sys-motion-duration-[\w-]+):/g)]
    .map(([,name]) => name+':0ms').join(';');
// Opposite inset highlights and shadows model the rim and the curved face.
function curvature(amount) {
    const depth = Math.abs(amount)/100;
    const layer = (offset, blur, color, strength) => {
        const size = Math.sign(amount)*offset+'px';
        return 'inset '+size+' '+size+' '+blur+'px rgb('+color+' / '+(depth*strength).toFixed(3)+')';
    };
    return [layer(1.2,1.8,'255 255 255',.38),layer(-1.2,1.8,'0 0 0',.38),
        layer(8,10,'255 255 255',.54),layer(-8,10,'0 0 0',.56)].join(',');
}
export function styleSheet(theme,values,root) {
    const tokens = [];
    if (values.labelPosition !== 'tooltip' || Object.values(theme.icons).includes(null)) {
        tokens.push('--gramlot-rail-width:'+(values.labelPosition === 'beside' ? '11rem' : '7rem'),
            '--gramlot-rail-height:'+(values.labelPosition === 'beside' ? '3.2rem' : '4.5rem'));
    }
    if (values.bevel) tokens.push('--gramlot-button-bevel:'+curvature(values.bevel),
        '--gramlot-button-pressed-bevel:'+curvature(-values.bevel),'--gramlot-toolbar-bevel:'+curvature(values.bevel));
    for (const [key,token] of [['iconSize','size'],['iconBoxPadding','box-padding'],['iconBoxRadius','box-radius']]) {
        if (values[key] !== geometryDefaults[key]) tokens.push('--gramlot-icon-'+token+':'+values[key]+'px');
    }
    if (values.fontSize) tokens.push('--gramlot-font-scale:'+(1 + values.fontSize / 16));
    if (!values.motion) tokens.push(noMotion, '--gramlot-grid-loading-animation:none', 'scroll-behavior:auto');
    for (const [key,value] of Object.entries(theme.icons)) {
        if (value && root) tokens.push('--gramlot-comp-icon-image-'+key+':url('+JSON.stringify(root+'gramlot-index/phosphor/'+value+'.svg')+')');
    }
    return (values.palette === 'default' ? (Object.hasOwn(showcaseStyles,theme.name) ? showcaseStyles[theme.name] : theme.css) : '') +
        (tokens.length ? '\n:root{'+tokens.join(';')+'}' : '') +
        (values.motion ? '' : '\n*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}');
}
