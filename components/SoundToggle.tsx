import { IconSoundOff, IconSoundOn } from "@/components/icons";
import { m } from "@/lib/messages";

export function SoundToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className="ui-button ui-button-sm ui-button-quiet fixed right-3 top-3 z-50 bg-canvas/80"
    >
      {on ? <IconSoundOn className="size-4" /> : <IconSoundOff className="size-4" />}
      {on ? m.gift.soundOn : m.gift.soundOff}
    </button>
  );
}
