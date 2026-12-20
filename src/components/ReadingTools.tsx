import React, { useRef, useState } from 'react';
import { BookOpen, Volume2, VolumeX, X, Maximize2, Minimize2 } from 'lucide-react';
import { AMBIENT_SOUNDSCAPES, useAmbientAudio } from '../lib/ambientAudio';

const lessons = [
  [
    'Pick a picture',
    'Open Color by Number for a guided picture, Mystery Mosaics for a surprise, or Freehand Books to choose your own brushes.',
  ],
  [
    'Follow the color',
    'Tap a numbered color, then tap a striped shape with the same number. Drag across matching shapes to fill several at once. Hint finds the next one.',
  ],
  [
    'Come back anytime',
    'Use Resume on Home to pick up where you left off. Guest art stays in this browser. For other devices, sign in with the same Google account and check Saved Projects.',
  ],
];

export function ReadingTools() {
  const guide = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const audio = useAmbientAudio();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <button
        type="button"
        className="inline-flex items-center gap-2 min-h-11 font-semibold"
        onClick={() => {
          setStep(0);
          guide.current?.showModal();
        }}
      >
        <BookOpen size={17} />
        Quick tour
      </button>
      <div className="flex items-center gap-2">
        {audio.mode === 'off' ? <VolumeX aria-hidden size={17} /> : <Volume2 aria-hidden size={17} />}
        <select
          aria-label="Reading nook sounds"
          value={audio.mode}
          className="rounded-full border border-current/20 bg-[var(--paper)] px-3 min-h-11"
          onChange={(e) => {
            const sound = AMBIENT_SOUNDSCAPES.find((s) => s.id === e.target.value);
            if (sound) audio.setMode(sound.id);
          }}
        >
          {AMBIENT_SOUNDSCAPES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        {audio.mode !== 'off' && (
          <input
            className="w-20 min-h-11 accent-emerald-700"
            aria-label="Ambience volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={audio.volume}
            onChange={(e) => audio.setVolume(+e.target.value)}
          />
        )}
      </div>
      <dialog ref={guide} aria-label="Quick tour" className="cover-dialog">
        <button
          aria-label="Close tour"
          className="float-right p-3"
          onClick={() => guide.current?.close()}
        >
          <X />
        </button>
        <div aria-live="polite">
          <small>
            Quick tour · {step + 1} of {lessons.length}
          </small>
          <h2>{lessons[step][0]}</h2>
          <p>{lessons[step][1]}</p>
        </div>
        <div className="flex justify-end gap-4 mt-6">
          {step > 0 && <button onClick={() => setStep(step - 1)}>Previous</button>}
          <button
            className="bg-[#194b40] text-white rounded-xl min-h-11 px-5"
            onClick={() => (step === lessons.length - 1 ? guide.current?.close() : setStep(step + 1))}
          >
            {step === lessons.length - 1 ? 'Start exploring' : 'Next'}
          </button>
        </div>
      </dialog>
    </div>
  );
}

export function FocusSwitch({ active, toggle }: { active: boolean; toggle: () => void }) {
  const Icon = active ? Minimize2 : Maximize2;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={active}
      aria-label={active ? 'Exit puzzle focus' : 'Enter puzzle focus'}
      className="inline-flex items-center justify-center gap-1 rounded-xl border border-current/20 min-h-11 min-w-11 px-2"
    >
      <Icon size={16} />
      <span className="hidden lg:inline">{active ? 'Show tools' : 'Focus'}</span>
    </button>
  );
}

export function FinishRibbon() {
  return (
    <div
      role="status"
      className="finish-ribbon mx-auto w-fit rounded-full border border-[#c79346] bg-[#164839] text-[#fff0c8] px-5 py-2 font-display text-base"
    >
      ✦ Picture complete ✦
    </div>
  );
}
