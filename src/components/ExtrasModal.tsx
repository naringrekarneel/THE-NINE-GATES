import React, { useState } from 'react';

interface ExtraItem {
  id: string;
  title: string;
  role: string;
  image: string;
  note: string;
  wide?: boolean;
}

const EXTRAS_ITEMS: ExtraItem[] = [
  {
    id: 'protagonist',
    title: 'Tether — The Unworthy Warrior',
    role: 'Protagonist · Mortal Design',
    image: './assets/extras/protagonist.webp',
    note: 'Age 20. Nervous, bruised young soldier wearing a saffron-ochre turban, tattered rust-and-slate tunic, chipped sword, and battered round shield.',
  },
  {
    id: 'trainer',
    title: 'The Veteran Trainer',
    role: 'Mentor · Courtyard Master',
    image: './assets/extras/trainer.webp',
    note: 'Silver-haired masked mentor in a deep indigo turban and patterned cloak, leaning calmly on his wooden training staff with scroll and twin daggers.',
  },
  {
    id: 'recruit-a',
    title: 'Recruit A',
    role: 'Fellow Soldier · Spearman',
    image: './assets/extras/recruit_a.webp',
    note: 'Age 20. Smirking fellow recruit clad in battered iron chestplate over faded red tunic, clutching a long spear and round buckler.',
  },
  {
    id: 'recruit-b',
    title: 'Recruit B',
    role: 'Fellow Soldier · Vanguard',
    image: './assets/extras/recruit_b.webp',
    note: 'Age 20. Stern, heavy-set recruit in olive quilted armor, riveted iron pauldrons, and dark bandana, hoisting a massive warhammer.',
  },
  {
    id: 'mother',
    title: 'The Mother',
    role: 'Secret Veteran · Heart of the Story',
    image: './assets/extras/mother.webp',
    note: 'Warm, gentle mother in a patterned crimson shawl and indigo embroidered skirt, wearing her golden pendant and quietly concealing a dagger beneath her sash.',
  },
  {
    id: 'ashen-keeper',
    title: 'Demon I — The Ashen Keeper',
    role: 'Commander · Guardian of the Dying Flame',
    image: './assets/refs/ashen_keeper.jpg',
    note: 'Commanding the first courtyard siege from behind his demon army with a broken temple-wheel halo, swinging bronze bells, ember claws, and chained lantern.',
    wide: true,
  },
  {
    id: 'training-ground',
    title: 'The Training Ground',
    role: 'Environment Concept · Act I',
    image: './assets/extras/training_ground.webp',
    note: 'Sunlit sandstone fort courtyard with a central mandapa pavilion, chhatri watchtowers, weapon racks, archery targets, and a carved courtyard shrine.',
    wide: true,
  },
];

interface ExtrasModalProps {
  onClose: () => void;
}

export const ExtrasModal: React.FC<ExtrasModalProps> = ({ onClose }) => {
  const [selected, setSelected] = useState<ExtraItem | null>(null);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#05060a]/86 p-4 backdrop-blur-[3px] animate-fade-in-slow"
      onClick={() => (selected ? setSelected(null) : onClose())}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden border border-[#f5d076]/35 bg-[#0b0e16]/96 shadow-[0_28px_80px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#253047] px-6 py-4">
          <div>
            <span className="font-display text-[10px] uppercase tracking-[0.36em] text-[#f5d076]/75">
              Archive of Ash &amp; Iron
            </span>
            <h2 className="font-display text-2xl tracking-[0.22em] text-[#f3ede0]">
              Extras · Concept Gallery
            </h2>
          </div>
          <button
            type="button"
            onClick={selected ? () => setSelected(null) : onClose}
            className="border border-[#2f3b54] px-3 py-1 font-display text-xs uppercase tracking-[0.18em] text-[#a7b2c7] transition hover:border-[#f5d076]/60 hover:text-[#f5d076]"
          >
            {selected ? '← Back' : 'Esc'}
          </button>
        </div>

        {/* Lightbox detail view OR Grid */}
        {selected ? (
          <div className="flex flex-col items-center gap-4 overflow-y-auto p-6 md:flex-row md:items-start">
            <div className="flex max-h-[64vh] flex-1 items-center justify-center overflow-hidden border border-[#2c3852] bg-[#090b10]">
              <img
                src={selected.image}
                alt={selected.title}
                className="max-h-[62vh] w-auto object-contain"
              />
            </div>
            <div className="w-full shrink-0 space-y-3 md:w-64">
              <p className="font-display text-[11px] uppercase tracking-[0.28em] text-[#f5d076]/80">
                {selected.role}
              </p>
              <h3 className="font-display text-2xl tracking-[0.12em] text-[#f3ede0]">
                {selected.title}
              </h3>
              <div className="divine-hairline h-px w-full" />
              <p className="font-body text-lg leading-relaxed text-[#c6d0e3]">
                {selected.note}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-2 lg:grid-cols-4">
            {EXTRAS_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item)}
                className={`group flex flex-col overflow-hidden border border-[#253047] bg-[#0f1420]/90 text-left transition hover:border-[#f5d076]/65 hover:shadow-[0_0_24px_rgba(245,208,118,0.14)] ${
                  item.wide ? 'sm:col-span-2 lg:col-span-4 lg:flex-row' : ''
                }`}
              >
                <div
                  className={`overflow-hidden bg-[#090b10] ${
                    item.wide ? 'aspect-video w-full lg:w-[58%]' : 'aspect-[3/4] w-full'
                  }`}
                >
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-center p-4">
                  <span className="font-display text-[10px] uppercase tracking-[0.24em] text-[#f5d076]/75">
                    {item.role}
                  </span>
                  <h3 className="mt-1 font-display text-base tracking-[0.12em] text-[#f0e9da] group-hover:text-[#f5d076]">
                    {item.title}
                  </h3>
                  {item.wide && (
                    <p className="mt-2 font-body text-base leading-relaxed text-[#9aa6be]">
                      {item.note}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
