// Settings names are independent of standalone profile names. Blue lives in Base.
export const antPalettes = {
    default: {seed:'#0090ff'},
    indigo: {seed:'#4635ff'},
    purple: {seed:'#ab24da'},
    green: {seed:'#098038'},
    teal: {seed:'#007f86'},
    orange: {seed:'#ff8300'},
    red: {seed:'#ef003f'},
    neutral: {seed:'#7a7a7a'},
};

export const paletteFamilies = {primary:'Primary', secondary:'Secondary', tertiary:'Tertiary'};
export const steps = Array.from({length:10}, (_,i)=>i+1);

function luminance(hex) {
    const [r,g,b] = hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255)
        .map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
    return 0.2126*r+0.7152*g+0.0722*b;
}

// Links also appear on raised buttons and headers. Test every actual surface.
function readableAccent(scale,colors,custom) {
    const roles = ['bg-layout','bg-container','bg-base','bg-elevated'];
    if (custom) roles.push('fill','fill-secondary','fill-tertiary');
    const surfaces = roles.map(key=>luminance(colors[key])+.05);
    const stepsByDistance = [5,4,6,3,7,2,8,1,9,0];
    for (const index of stepsByDistance) {
        const foreground = luminance(scale[index])+.05;
        if (surfaces.every(base=>Math.max(foreground/base,base/foreground)>=4.5)) return scale[index];
    }
    return ink(colors['bg-container']);
}

export function ink(hex) {
    return luminance(hex)>0.1791287847?'#000000':'#ffffff';
}

// The Ant scale and semantic accent stay intact. Only filled controls
// need a step that can also carry a layer of their own foreground.
export function buttonPair(scale, index, opacity) {
    const candidates = scale.map((color,i)=>({color,distance:Math.abs(i-index)}));
    candidates.sort((a,b)=>a.distance-b.distance);
    let best, highest = 0;
    for (const {color} of candidates) {
        const foreground = ink(color);
        const channel = foreground==='#ffffff' ? 255 : 0;
        const mixed = color.slice(1).match(/../g).map(pair=>
            Math.round(parseInt(pair,16)*(1-opacity)+channel*opacity).toString(16).padStart(2,'0')).join('');
        const value = luminance('#'+mixed)+0.05;
        const ratio = channel ? 1.05/value : value/0.05;
        if (ratio>highest) {
            highest=ratio;
            best={color,foreground};
        }
        if (ratio>=4.5) break;
    }
    return best;
}

// One-based indices identify the source step even when hex values repeat.
export function accentSteps(family,dark) {
    const raised = dark && family==='primary';
    const hover = dark ? 7 : 5, active = dark ? 5 : 7;
    return {
        [family+'-bg']:raised ? 3 : 1, [family+'-bg-hover']:raised ? 4 : 2,
        [family+'-border']:3, [family+'-border-hover']:4,
        [family]:6, [family+'-hover']:hover, [family+'-active']:active,
        [family+'-text']:6, [family+'-text-hover']:hover, [family+'-text-active']:active
    };
}

// Ant 6 uses a different step for hover in dark mode. Its primary
// backgrounds also follow the border pair in that mode.
// Keep the stock Ant neutrals until this mode has an explicit background.
function standardSurfaces(bg,dark) {
    const text = dark?'#ffffff':'#000000';
    return {
        'bg-container':bg,'bg-base':dark?'#000000':'#ffffff',
        'bg-layout':dark?'#000000':'#f5f5f5','bg-elevated':dark?'#1f1f1f':'#ffffff',
        'bg-spotlight':dark?'#424242':'#262626','text-light-solid':'#ffffff',
        'text':dark?'#d9d9d9':'#1f1f1f',
        'text-secondary':dark?'#a6a6a6':'#595959',
        'text-tertiary':dark?'#737373':'#8c8c8c','fill':dark?'#2e2e2e':'#d9d9d9',
        'fill-secondary':dark?'#1f1f1f':'#f0f0f0','fill-tertiary':dark?'#141414':'#f5f5f5',
        'border':dark?'#424242':'#d9d9d9','border-secondary':dark?'#303030':'#f0f0f0',
        'shadow':'#000000','bg-mask':'#000000','text-base':text
    };
}

function contrast(a,b) {
    const x = luminance(a)+.05, y = luminance(b)+.05;
    return Math.max(x,y)/Math.min(x,y);
}

// Interpolate toward a neutral endpoint in sRGB to keep the seed hue.
// Test the rounded output, including when a mid-tone leaves little headroom.
function environment(bg) {
    const foreground = ink(bg);
    const channels = bg.slice(1).match(/../g).map(pair=>parseInt(pair,16));
    function shade(end,weight) {
        return '#'+channels.map(c=>Math.round(c+(end-c)*weight).toString(16).padStart(2,'0')).join('');
    }
    const toward = foreground==='#000000' ? 0 : 255;
    const away = 255-toward;
    function surface(amount) {
        for (let i=amount;i>0;i--) {
            const color = shade(toward,i/100);
            if (contrast(foreground,color)>=4.5) return color;
        }
        return bg;
    }
    const layout = surface(4);
    const fill = surface(12);
    const elevated = shade(away,.32);
    const base = shade(away,.12);
    const surfaces = [bg,layout,base,elevated,fill];
    function textColor(start) {
        for (let i=start;i<100;i++) {
            const color = shade(toward,i/100);
            if (surfaces.every(surface=>contrast(surface,color)>=4.5)) return color;
        }
        return foreground;
    }
    return {
        'bg-container':bg,'bg-base':base,'bg-layout':layout,'bg-elevated':elevated,
        'bg-spotlight':shade(0,.78),'text-light-solid':'#ffffff',
        'text-base':foreground,text:foreground,'text-secondary':textColor(76),
        'text-tertiary':textColor(56),fill,'fill-secondary':surface(7),
        'fill-tertiary':surface(2),border:shade(toward,.24),
        'border-secondary':shade(toward,.14),shadow:'#000000','bg-mask':'#000000'
    };
}

export function antColors(generate,seeds,dark,background,opacity=0.1) {
    if (typeof dark!=='boolean') throw new TypeError('Expected boolean mode');
    const bg = background ?? (dark?'#141414':'#ffffff');
    if (typeof bg!=='string' || !/^#[a-f0-9]{6}$/i.test(bg)) throw new TypeError('Expected a #RRGGBB background');
    const colors = background ? environment(bg) : standardSurfaces(bg,dark);
    const inputs = {primary:seeds.primary,secondary:seeds.secondary??seeds.primary,
        tertiary:seeds.tertiary??seeds.primary,error:'#ff4d4f',success:'#52c41a',warning:'#faad14',info:'#1677ff'};
    for (const [family,seed] of Object.entries(inputs)) {
        if (typeof seed!=='string' || !/^#[a-f0-9]{6}$/i.test(seed)) throw new TypeError('Invalid '+family+' color');
        const scale = generate(seed,{theme:dark?'dark':'default'});
        steps.forEach(n=>colors[family+'-'+n]=scale[n-1]);
        if (family==='primary') {
            colors.link = readableAccent(scale,colors,background);
            const pair = buttonPair(scale,5,opacity);
            colors['primary-button'] = pair.color;
            colors['primary-button-ink'] = pair.foreground;
        }
        for (const [role,step] of Object.entries(accentSteps(family,dark))) {
            colors[role] = scale[step-1];
        }
        Object.assign(colors,{
            [family+'-ink']:ink(scale[5]),[family+'-bg-ink']:ink(colors[family+'-bg'])
        });
    }
    return Object.fromEntries(Object.entries(colors).map(([name,value])=>['--gramlot-color-'+name,value]));
}

// Clear inherited custom surfaces when only the other mode has an override.
export function surfaceVariables(colors,recipe,mode) {
    if (!recipe.light && !recipe.dark) return {};
    return {
        '--gramlot-surface-muted':recipe[mode] ? colors['--gramlot-color-bg-layout'] : 'initial',
        '--gramlot-surface-contrasted':recipe[mode] ? colors['--gramlot-color-fill'] : 'initial'
    };
}

export function paletteStylesheet(light, dark) {
    const declarations = colors => Object.entries(colors)
        .map(([name,value]) => '    ' + name + ': ' + value + ';').join('\n');
    return `@layer gramlot.tokens {
  :root, [data-theme="light"] {
    color-scheme: light;
${declarations(light)}
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      color-scheme: dark;
${declarations(dark).replaceAll('    --','      --')}
    }
  }
  :root[data-theme="dark"], [data-theme="dark"], .gramlot-toolbar-graphite {
    color-scheme: dark;
${declarations(dark)}
  }
}`;
}
