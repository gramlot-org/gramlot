import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../../themes/mela/theme.css',import.meta.url),'utf8');
const parse=text=>Object.fromEntries([...text.matchAll(/--md-sys-color-([\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map(m=>[m[1],m[2]]));
const light=parse(css.slice(0,css.indexOf('@media (prefers-color-scheme')));
const dark={...light,...parse(css.slice(css.indexOf(':root[data-theme="dark"]'),css.indexOf('@layer gramlot.base')))};
const luminance=hex=>hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
for(const [name,p] of Object.entries({light,dark}))test(`Mela ${name}: readable text, action and field boundaries`,()=>{
 const rgb = name => p[name].slice(1).match(/../g).map(v=>parseInt(v,16));
 p.hover = '#' + rgb('primary').map((v,i)=>Math.round(v*.92+rgb('on-primary')[i]*.08).toString(16).padStart(2,'0')).join('');
 for(const [foreground,background,min] of [['on-surface','surface',4.5],['on-surface-variant','surface',4.5],
  ['primary','surface',4.5],['on-secondary-container','secondary-container',4.5],
  ['on-primary','primary',4.5],['on-primary','hover',4.5],['outline','surface-container-lowest',3]]){
  assert.ok(p[foreground]&&p[background],`${foreground}/${background} is defined`);
  assert.ok(contrast(p[foreground],p[background])>=min,`${foreground}/${background}: ${contrast(p[foreground],p[background]).toFixed(2)} < ${min}`);
 }
});
