import React, { useEffect, useRef } from 'react';
import { FigureId } from '../types/game';

interface PixelPortrait96Props {
  figureId: FigureId;
  name: string;
  faction: 'ARMY' | 'NAVY' | 'CABINET';
  alive?: boolean;
  inOffice?: boolean;
  className?: string;
}

interface PortraitSpec {
  hasCap: boolean;
  capStyle: 'ARMY' | 'NAVY' | 'FIELD' | 'NONE';
  hairColor: string;
  hairStyle: 'BALD' | 'SHORT' | 'PARTED' | 'SWEPT';
  skinBase: string;
  skinShadow: string;
  jawWidth: 'NARROW' | 'NORMAL' | 'BROAD';
  glasses: 'NONE' | 'ROUND' | 'RECT';
  mustache: 'NONE' | 'TOOTHBRUSH' | 'TRIMMED' | 'FULL_WHITE' | 'WIDE';
  thickBrows: boolean;
  ageLines: boolean;
}

const PORTRAIT_SPECS: Record<FigureId, PortraitSpec> = {
  tojo: {
    hasCap: true,
    capStyle: 'ARMY',
    hairColor: '#4A433C',
    hairStyle: 'BALD',
    skinBase: '#E5C49F',
    skinShadow: '#C7A078',
    jawWidth: 'NORMAL',
    glasses: 'ROUND',
    mustache: 'TOOTHBRUSH',
    thickBrows: false,
    ageLines: true,
  },
  sugiyama: {
    hasCap: true,
    capStyle: 'ARMY',
    hairColor: '#9C968E',
    hairStyle: 'SHORT',
    skinBase: '#DFBC96',
    skinShadow: '#BE966C',
    jawWidth: 'BROAD',
    glasses: 'NONE',
    mustache: 'WIDE',
    thickBrows: true,
    ageLines: true,
  },
  terauchi: {
    hasCap: true,
    capStyle: 'ARMY',
    hairColor: '#CFCAC2',
    hairStyle: 'SHORT',
    skinBase: '#E2C09B',
    skinShadow: '#C19A71',
    jawWidth: 'NORMAL',
    glasses: 'NONE',
    mustache: 'FULL_WHITE',
    thickBrows: true,
    ageLines: true,
  },
  yamashita: {
    hasCap: true,
    capStyle: 'FIELD',
    hairColor: '#3D3732',
    hairStyle: 'SHORT',
    skinBase: '#D9B189',
    skinShadow: '#B5895F',
    jawWidth: 'BROAD',
    glasses: 'NONE',
    mustache: 'TRIMMED',
    thickBrows: true,
    ageLines: false,
  },
  umezu: {
    hasCap: true,
    capStyle: 'ARMY',
    hairColor: '#4E4842',
    hairStyle: 'SHORT',
    skinBase: '#E9CCB0',
    skinShadow: '#C8A583',
    jawWidth: 'NARROW',
    glasses: 'RECT',
    mustache: 'NONE',
    thickBrows: false,
    ageLines: true,
  },
  anami: {
    hasCap: false,
    capStyle: 'NONE',
    hairColor: '#2E2924',
    hairStyle: 'PARTED',
    skinBase: '#E2BE98',
    skinShadow: '#C0986E',
    jawWidth: 'NORMAL',
    glasses: 'NONE',
    mustache: 'TRIMMED',
    thickBrows: true,
    ageLines: false,
  },
  yamamoto: {
    hasCap: true,
    capStyle: 'NAVY',
    hairColor: '#A8A39B',
    hairStyle: 'SHORT',
    skinBase: '#E0BC97',
    skinShadow: '#BC946B',
    jawWidth: 'BROAD',
    glasses: 'NONE',
    mustache: 'NONE',
    thickBrows: true,
    ageLines: true,
  },
  nagano: {
    hasCap: true,
    capStyle: 'NAVY',
    hairColor: '#D6D1C8',
    hairStyle: 'SHORT',
    skinBase: '#E3C2A0',
    skinShadow: '#BF9973',
    jawWidth: 'BROAD',
    glasses: 'NONE',
    mustache: 'NONE',
    thickBrows: true,
    ageLines: true,
  },
  shimada: {
    hasCap: true,
    capStyle: 'NAVY',
    hairColor: '#524C45',
    hairStyle: 'SHORT',
    skinBase: '#E4C4A2',
    skinShadow: '#C39D77',
    jawWidth: 'BROAD',
    glasses: 'ROUND',
    mustache: 'TOOTHBRUSH',
    thickBrows: false,
    ageLines: true,
  },
  koga: {
    hasCap: true,
    capStyle: 'NAVY',
    hairColor: '#3A3530',
    hairStyle: 'SHORT',
    skinBase: '#DEC09E',
    skinShadow: '#BA9670',
    jawWidth: 'NARROW',
    glasses: 'NONE',
    mustache: 'TRIMMED',
    thickBrows: true,
    ageLines: true,
  },
  ozawa: {
    hasCap: true,
    capStyle: 'NAVY',
    hairColor: '#48423B',
    hairStyle: 'SHORT',
    skinBase: '#D9B690',
    skinShadow: '#B28B63',
    jawWidth: 'NARROW',
    glasses: 'NONE',
    mustache: 'NONE',
    thickBrows: true,
    ageLines: true,
  },
  yonai: {
    hasCap: false,
    capStyle: 'NONE',
    hairColor: '#C9C4BB',
    hairStyle: 'SWEPT',
    skinBase: '#E5C5A3',
    skinShadow: '#C29D76',
    jawWidth: 'NORMAL',
    glasses: 'NONE',
    mustache: 'NONE',
    thickBrows: true,
    ageLines: true,
  },
  kido: {
    hasCap: false,
    capStyle: 'NONE',
    hairColor: '#3B3630',
    hairStyle: 'PARTED',
    skinBase: '#E8CAA8',
    skinShadow: '#C7A47F',
    jawWidth: 'NARROW',
    glasses: 'ROUND',
    mustache: 'TOOTHBRUSH',
    thickBrows: false,
    ageLines: true,
  },
  shigemitsu: {
    hasCap: false,
    capStyle: 'NONE',
    hairColor: '#767067',
    hairStyle: 'PARTED',
    skinBase: '#E4C3A0',
    skinShadow: '#C19A72',
    jawWidth: 'NORMAL',
    glasses: 'ROUND',
    mustache: 'NONE',
    thickBrows: false,
    ageLines: true,
  },
};

export const PixelPortrait96: React.FC<PixelPortrait96Props> = ({
  figureId,
  name,
  faction,
  alive = true,
  inOffice = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spec = PORTRAIT_SPECS[figureId];
    const S = 3; // 32 * 3 = 96x96 crisp pixels
    ctx.imageSmoothingEnabled = false;

    const p = (gx: number, gy: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(gx * S, gy * S, w * S, h * S);
    };

    // 1. Aged parchment dithered background (32x32)
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const dither = ((x + y) & 3) === 0;
        p(x, y, 1, 1, dither ? '#DDD0AC' : '#E9DFC1');
      }
    }

    // Subtle archival portrait vignette border
    ctx.fillStyle = 'rgba(34, 29, 24, 0.14)';
    ctx.fillRect(2 * S, 2 * S, 28 * S, 1 * S);
    ctx.fillRect(2 * S, 29 * S, 28 * S, 1 * S);

    // 2. Shoulders & Uniform Tunic (y = 22..31)
    if (faction === 'ARMY') {
      p(4, 23, 24, 9, '#55633B'); // Khaki tunic
      p(4, 23, 4, 9, '#44502E');
      p(24, 23, 4, 9, '#44502E');
      // Epaulettes / Gold shoulder boards
      p(5, 22, 5, 2, '#D7B458');
      p(22, 22, 5, 2, '#D7B458');
      // Collar & crimson-gold rank tabs
      p(12, 22, 8, 3, '#3E492A');
      p(11, 23, 3, 2, '#AD261F');
      p(18, 23, 3, 2, '#AD261F');
      p(12, 23, 1, 1, '#E6C667');
      p(19, 23, 1, 1, '#E6C667');
      // Medal ribbon bar
      p(8, 27, 4, 1, '#AD261F');
      p(9, 27, 1, 1, '#E6C667');
      // Center buttons
      p(15, 26, 2, 1, '#D7B458');
      p(15, 29, 2, 1, '#D7B458');
    } else if (faction === 'NAVY') {
      p(4, 23, 24, 9, '#1D3349'); // Navy dress dark indigo
      p(4, 23, 4, 9, '#142536');
      p(24, 23, 4, 9, '#142536');
      // Gold Admiral shoulder boards
      p(5, 22, 5, 2, '#DFBE60');
      p(22, 22, 5, 2, '#DFBE60');
      // White shirt V + black tie + dark high collar
      p(13, 22, 6, 4, '#F4ECD6');
      p(15, 23, 2, 5, '#121921');
      p(11, 22, 2, 3, '#142536');
      p(19, 22, 2, 3, '#142536');
      // Gold braid accents
      p(8, 27, 4, 1, '#DFBE60');
      p(14, 28, 1, 1, '#DFBE60');
      p(17, 28, 1, 1, '#DFBE60');
    } else {
      // Cabinet / Court formal morning coat
      p(4, 23, 24, 9, '#2D2926');
      p(5, 22, 22, 2, '#3A3531');
      // Wing collar & formal tie
      p(13, 22, 6, 5, '#F7F0DC');
      p(15, 23, 2, 6, '#564C40');
      p(12, 23, 2, 4, '#1F1B18');
      p(18, 23, 2, 4, '#1F1B18');
    }

    // 3. Neck & Head shape
    p(13, 19, 6, 4, spec.skinShadow);
    p(14, 19, 4, 3, spec.skinBase);

    const headX = spec.jawWidth === 'BROAD' ? 9 : spec.jawWidth === 'NARROW' ? 11 : 10;
    const headW = spec.jawWidth === 'BROAD' ? 14 : spec.jawWidth === 'NARROW' ? 10 : 12;
    p(headX, 8, headW, 11, spec.skinBase);
    // Chin / Jaw taper
    p(headX + 1, 19, headW - 2, 2, spec.skinBase);
    p(headX + 2, 20, headW - 4, 1, spec.skinShadow);
    // Cheek shadow
    p(headX, 15, 1, 4, spec.skinShadow);
    p(headX + headW - 1, 15, 1, 4, spec.skinShadow);

    // Ears
    p(headX - 1, 12, 1, 4, spec.skinShadow);
    p(headX + headW, 12, 1, 4, spec.skinShadow);

    // 4. Hair or Military Peaked Cap
    if (spec.hasCap) {
      if (spec.capStyle === 'ARMY') {
        p(8, 3, 16, 4, '#5A673E');
        p(9, 2, 14, 2, '#687749');
        p(9, 7, 14, 2, '#AD261F'); // Red band
        p(15, 5, 2, 2, '#E6C667'); // Gold Army star
        p(9, 9, 14, 1, '#221D18'); // Visor peak
        p(10, 10, 12, 1, '#3A322A');
      } else if (spec.capStyle === 'FIELD') {
        p(9, 4, 14, 5, '#5E6B42');
        p(10, 3, 12, 2, '#6B7A4B');
        p(15, 6, 2, 1, '#E6C667');
        p(9, 9, 14, 1, '#3D472B');
      } else {
        // Navy Admiral peaked cap
        p(8, 3, 16, 4, '#1D3349');
        p(9, 2, 14, 2, '#27435E');
        p(9, 7, 14, 2, '#132130'); // Black mohair band
        p(14, 5, 4, 2, '#DFBE60'); // Gold anchor crest
        p(15, 4, 2, 1, '#E6C667');
        p(9, 9, 14, 1, '#1A1816'); // Black patent visor
        p(11, 9, 10, 1, '#C5A448'); // Admiral gold braid rim
      }
      // Sideburn tufts
      p(headX, 10, 1, 2, spec.hairColor);
      p(headX + headW - 1, 10, 1, 2, spec.hairColor);
    } else {
      if (spec.hairStyle === 'SWEPT') {
        p(9, 4, 14, 4, spec.hairColor);
        p(10, 3, 12, 2, spec.hairColor);
        p(9, 8, 2, 4, spec.hairColor);
        p(21, 8, 2, 4, spec.hairColor);
      } else if (spec.hairStyle === 'PARTED') {
        p(9, 5, 14, 4, spec.hairColor);
        p(10, 4, 12, 2, spec.hairColor);
        p(12, 5, 1, 2, '#E5C5A3'); // Hair part line
        p(9, 9, 1, 3, spec.hairColor);
        p(22, 9, 1, 3, spec.hairColor);
      }
    }

    // 5. Eyes & Brows (y = 12..14)
    const browColor = spec.thickBrows ? '#2C2620' : '#4A4137';
    p(12, 12, 3, 1, browColor);
    p(17, 12, 3, 1, browColor);
    // Eyes
    p(13, 13, 2, 1, '#221D18');
    p(17, 13, 2, 1, '#221D18');
    p(12, 13, 1, 1, '#F7F0DC');
    p(19, 13, 1, 1, '#F7F0DC');

    // Glasses
    if (spec.glasses === 'ROUND') {
      ctx.fillStyle = '#221D18';
      p(12, 12, 3, 1, '#221D18');
      p(17, 12, 3, 1, '#221D18');
      p(12, 15, 3, 1, '#221D18');
      p(17, 15, 3, 1, '#221D18');
      p(11, 13, 1, 2, '#221D18');
      p(15, 13, 2, 1, '#221D18'); // nose bridge
      p(20, 13, 1, 2, '#221D18');
    } else if (spec.glasses === 'RECT') {
      p(11, 13, 1, 2, '#3D352E');
      p(20, 13, 1, 2, '#3D352E');
      p(12, 15, 3, 1, '#3D352E');
      p(17, 15, 3, 1, '#3D352E');
      p(15, 13, 2, 1, '#3D352E');
    }

    // Nose & Age lines
    p(15, 14, 2, 2, spec.skinShadow);
    p(16, 15, 1, 1, '#A57B54');
    if (spec.ageLines) {
      p(12, 16, 1, 2, spec.skinShadow);
      p(19, 16, 1, 2, spec.skinShadow);
    }

    // 6. Mustache & Mouth (y = 17..19)
    if (spec.mustache === 'TOOTHBRUSH') {
      p(15, 17, 2, 1, '#2A231D');
    } else if (spec.mustache === 'TRIMMED') {
      p(13, 17, 6, 1, '#362F28');
    } else if (spec.mustache === 'WIDE') {
      p(12, 17, 8, 1, spec.hairColor);
      p(13, 18, 1, 1, spec.hairColor);
      p(18, 18, 1, 1, spec.hairColor);
    } else if (spec.mustache === 'FULL_WHITE') {
      p(12, 17, 8, 2, '#E5E0D5');
      p(13, 18, 6, 1, '#CFC9BC');
    }
    // Mouth line
    p(14, 18, 4, 1, '#8D5D48');

    // 7. Grayscale / Fallen overlay if deceased or resigned
    if (!alive || !inOffice) {
      const img = ctx.getImageData(0, 0, 96, 96);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const gray = Math.round(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
        d[i] = Math.min(255, gray + 14);
        d[i + 1] = Math.min(255, gray + 8);
        d[i + 2] = Math.max(0, gray - 6);
      }
      ctx.putImageData(img, 0, 0);
    }
  }, [figureId, faction, alive, inOffice]);

  return (
    <div className={`relative w-[96px] h-[96px] shrink-0 border-2 border-[#221D18] bg-[#E9DFC1] ${className}`}>
      <canvas
        ref={canvasRef}
        width={96}
        height={96}
        aria-label={`${name} 96x96像素肖像`}
        className="w-[96px] h-[96px] block pixelated"
      />
      {(!alive || !inOffice) && (
        <span className="absolute right-1 bottom-1 px-1 py-0.5 text-[10px] font-bold bg-[#F7F0DC]/90 border border-[#AD261F] text-[#AD261F] leading-none">
          {!alive ? '殉职' : '下野'}
        </span>
      )}
    </div>
  );
};
