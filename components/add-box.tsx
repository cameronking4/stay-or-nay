'use client';

import { ArrowRight, ClipboardPaste, Link2, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { findLinks } from '@/lib/airbnb';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

type Props = {
  /** Gets the pasted text once it has at least one Airbnb link in it. */
  onLinks: (text: string) => void;
  busy?: boolean;
  placeholder?: string;
  className?: string;
};

/** One field for getting homes in. Pasting is enough; there's nothing to press after it. */
export function AddBox({ onLinks, busy, placeholder = 'Paste an Airbnb link', className }: Props) {
  const [text, setText] = useState('');
  const [canPaste, setCanPaste] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => setCanPaste(Boolean(navigator.clipboard?.readText)), []);

  const take = (value: string) => {
    if (!findLinks(value).length) {
      toast("That doesn't look like an Airbnb link");
      return false;
    }
    setText('');
    onLinks(value);
    return true;
  };

  const pasted = (event: ClipboardEvent) => {
    const value = event.clipboardData.getData('text');
    if (!findLinks(value).length) return; // Let it land in the field so they can see what they pasted.
    event.preventDefault();
    take(value);
  };

  const pasteButton = async () => {
    try {
      const value = await navigator.clipboard.readText();
      if (!value.trim()) toast('Copy a link on Airbnb first');
      else if (!take(value)) field.current?.focus();
    } catch {
      // They said no to the paste prompt, or the browser did.
      field.current?.focus();
      toast('Tap the box and paste it there');
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) take(text);
  };

  return (
    <form
      onSubmit={submit}
      className={cn(
        'flex h-14 items-center gap-2 rounded-2xl border border-input bg-card pr-[7px] pl-4 transition-colors focus-within:border-foreground',
        className,
      )}
    >
      <Link2 size={19} className="shrink-0 text-faint" aria-hidden="true" />
      <input
        ref={field}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onPaste={pasted}
        placeholder={placeholder}
        aria-label={placeholder}
        inputMode="url"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        disabled={busy}
        className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
      />
      {busy ? (
        <span className="grid size-[42px] place-items-center text-muted-foreground">
          <LoaderCircle size={20} className="animate-spin" />
        </span>
      ) : text || !canPaste ? (
        <button
          type="submit"
          aria-label="Add"
          disabled={!text.trim()}
          className="grid size-[42px] shrink-0 place-items-center rounded-[11px] bg-primary text-primary-foreground transition-opacity disabled:opacity-30"
        >
          <ArrowRight size={19} />
        </button>
      ) : (
        <button
          type="button"
          onClick={pasteButton}
          className="flex h-[42px] shrink-0 items-center gap-2 rounded-[11px] bg-primary px-3.5 text-[15px] font-semibold text-primary-foreground transition-transform active:scale-[0.97]"
        >
          <ClipboardPaste size={17} /> Paste
        </button>
      )}
    </form>
  );
}
