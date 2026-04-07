import { For } from 'solid-js';
import { twc } from '@/styles';
import type { PadKey } from '@/WiperTool/domain/pads';
import { padProperties } from '@/WiperTool/domain/pads';
import { settingsValueChangedEvent, track } from '@/WiperTool/lib/analytics';
import { useSettings } from '@/WiperTool/providers/AppModelProvider';
import { padImages } from '@/WiperTool/ui/pads';

const Container = twc(
  'div',
  `
    flex
    flex-wrap
    flex-col
    sm:flex-row
    gap-2
  `,
);

const StyledButton = twc(
  'button',
  `
    inline-flex
    items-center
    gap-3
    rounded
    font-bold
    cursor-pointer
    bg-zinc-800
    hover:bg-zinc-700
    border
    border-zinc-700
    px-4
    py-2
    text-sm
    text-left
  `,
  {
    variants: {
      isSelected: {
        false: null,
        true: `
          outline-1
          outline-porange-500
          border-porange-500
          bg-zinc-700
        `,
      },
    },
  },
);

const PadThumb = twc(
  'img',
  `
    w-[80px]
    h-auto
    pointer-events-none
  `,
);

export function PadPicker() {
  const settings = useSettings();
  const pads = Object.values(padProperties);

  const handleClick = (padKey: PadKey) => () => {
    track(settingsValueChangedEvent('padType', 'hwsetup'));
    settings.actions.setSettings('padType', padKey);
  };

  return (
    <Container>
      <For each={pads}>
        {(pad) => (
          <StyledButton
            isSelected={pad.key === settings.padType()}
            onClick={handleClick(pad.key)}
          >
            <PadThumb
              src={padImages[pad.key]}
              alt={pad.name}
            />
            <span>{pad.name}</span>
          </StyledButton>
        )}
      </For>
    </Container>
  );
}
