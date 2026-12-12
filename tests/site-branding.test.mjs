import test from 'node:test';
import assert from 'node:assert/strict';
import {brandingDefaults,brandingError,brandingPresets,brandingThemes,contrast,presetPalette,mixBrandColors} from '../lib/site-branding.ts';

test('default palette is legible; unreadable text combinations are rejected',()=>{
 assert.equal(brandingError(brandingDefaults),'');
 assert(contrast('#147d67','#ffffff')>=4.5);
 assert.match(brandingError({...brandingDefaults,'site.color.primary':'#f0f0f0'}),/خوانا/);
 assert.match(brandingError({...brandingDefaults,'site.color.highlight':'#122b27'}),/تضاد/);
 assert.match(brandingError({...brandingDefaults,'site.color.hero':'#ffffff'}),/خوانا/);
 assert.match(brandingError({...brandingDefaults,'site.color.primary':'red'}),/شش‌رقمی/);
});

test('presets preserve readable controls in both themes and hero colours over the gradient',()=>{
 assert.deepEqual(brandingPresets.slice(0,3).map(p=>p.id),['sapphire-peach','indigo-lilac','burgundy-honey']);
 for(const {name,colors} of brandingPresets){
  const palette=presetPalette(colors),themes=brandingThemes(palette);
  assert.equal(brandingError(palette),'',name);
  for(const token of Object.values(themes)){
   assert(contrast(token['--primary'],token['--primary-foreground'])>=4.5,name);
   assert(contrast(token['--primary'],token['--card'])>=4.5,name);
   assert(contrast(token['--foreground'],token['--background'])>=4.5,name);
   assert(contrast(token['--muted-foreground'],token['--card'])>=4.5,name);
   assert(contrast(token['--input'],token['--card'])>=3,name);
   const brightest=mixBrandColors(token['--home-base'],'#ffffff',.82);
   assert(contrast(token['--home-highlight'],brightest)>=4.5,name);
  }
 }
});
