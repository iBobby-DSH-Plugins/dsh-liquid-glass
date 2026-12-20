import React from 'react';
import type {LensMaps} from './glass-optics';
import type {Material} from './preferences';

export type Lens = LensMaps & {id: string; width: number; height: number; material: Material};
export const lensAttributes = {sidebar: 'data-dsh-sidebar-lens', chat: 'data-dsh-bubble-lens'};

const luma = [.2126, .7152, .0722];
function colorMatrix(gain: number, luminance: number, offset: number, compression = 0) {
  return [
    ...luma.map((_, channel) => [
      ...luma.map((weight, i) => luminance * weight + (i === channel ? gain : 0)), 0, offset,
    ]),
    [...luma.map(weight => -compression * weight), 1, 0],
  ].flat().join(' ');
}

const clearTone = colorMatrix(1.059, -.107, .126);

const LensFilter = React.memo(function LensFilter({lens, dark}: {lens: Lens; dark: boolean}) {
  const {id, width, height, map, scale, material} = lens;
  const clear = material === 'clear';
  const shortSide = Math.min(width, height);
  const thickness = Math.min(1, Math.max(0, (shortSide - 64) / 40));
  const blur = clear ? .45 : .55 + Math.min(6, Math.max(0, shortSide - 64) * .048);
  const lightRegularTone = colorMatrix(1.17, -.593 + .024 * thickness, .412);
  const haze = (dark ? .81 : .905) - .12 * thickness;
  const frostOpacity = `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${haze} 0`;
  // Dark Regular rolls off highlights with the luminance of the backdrop.
  // Using alpha for that term lets source-over implement the quadratic curve.
  const compression = .44 + .15 * thickness;
  // Reserve headroom until the two Regular samples have been combined.
  // Recover it with the existing specular pass instead of clipping bright
  // channels in the intermediate dark material.
  const exposure = !clear && dark ? .96 : 1;
  const paper = (.128 + .125 / (compression + .005)) * 255 * exposure;
  // The top and bottom reflection of a large dark panel has more white
  // scatter. Add it in proportion to the headroom left in each channel.
  const scatter = .08 * Math.min(1, Math.max(0, (shortSide - 104) / 96));
  const glintGain = clear ? .41 : dark ? -.09 - .035 * thickness - scatter : -.027;
  const glintOffset = clear ? .328 : dark ? .198 - .022 * thickness + scatter : .15;
  return <filter id={id} x="0" y="0" width={width} height={height}
    filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
    <feImage href={map} preserveAspectRatio="none" x="0" y="0" width={width} height={height} result="encoded"/>
    {/* Even alpha represents neutral Y as 128/255. Recenter it exactly at .5
        to keep the flat part stationary at high zoom and device scales. */}
    <feColorMatrix in="encoded" type="matrix" result="lens"
      values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 ${-.5 / 255}`}/>
    <feGaussianBlur in="SourceGraphic" stdDeviation={blur} edgeMode="duplicate" result="detail"/>
    {clear || !dark
      ? <feColorMatrix in="detail" type="matrix" values={clear ? clearTone : lightRegularTone} result="tinted"/>
      : <>
        <feColorMatrix in="detail" type="matrix" values={colorMatrix(1.38 * exposure, (-.549 - .008 * thickness) * exposure,
          (.134 - .004 * thickness) * exposure, compression)} result="shade"/>
        <feFlood floodColor={`rgb(${paper} ${paper} ${paper})`} result="paper"/>
        <feComposite in="shade" in2="paper" operator="over" result="tinted"/>
      </>}
    <feDisplacementMap in="tinted" in2="lens" scale={scale}
      xChannelSelector="R" yChannelSelector="A" result="bent"/>
    {/* Only the fine image follows the bend. The diffuse component samples
        the wider neighborhood at its original position. */}
    {!clear && <>
      <feGaussianBlur in="tinted" stdDeviation={dark ? 11.65 : 12.4} edgeMode="duplicate" result="diffuse"/>
      <feColorMatrix in="diffuse" type="matrix" values={frostOpacity} result="wash"/>
      <feBlend in="wash" in2="bent" mode={dark ? 'darken' : 'lighten'} result="frost"/>
    </>}
    {/* Smooth the quantized rim after bending, before adding the glint. */}
    {clear && <feGaussianBlur in="bent" stdDeviation=".23" edgeMode="duplicate" result="smoothed"/>}
    <feImage href={lens.reflection} preserveAspectRatio="none" x="0" y="0" width={width} height={height} result="glint"/>
    <feComposite in={clear ? 'smoothed' : 'frost'} in2="glint" operator="arithmetic"
      k1={glintGain / exposure} k2={1 / exposure} k3={glintOffset}/>
  </filter>;
});

export function RefractionFilters({lenses, dark}: {lenses: Lens[]; dark: boolean}) {
  if (!lenses.length) return null;
  return <svg data-dsh-refraction="" aria-hidden="true" width="0" height="0" style={{position: 'absolute'}}>
    <defs>
      {lenses.map(lens => <LensFilter key={lens.id} lens={lens} dark={dark}/>)}
      <filter id="dsh-reading-backdrop" colorInterpolationFilters="sRGB">
        <feFlood floodColor="var(--dsw-alias-bg-layer-1, Canvas)" floodOpacity="0.94" result="paper"/>
        <feComposite in="SourceGraphic" in2="paper" operator="over"/>
      </filter>
    </defs>
  </svg>;
}
