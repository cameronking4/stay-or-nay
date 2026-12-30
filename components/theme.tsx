'use client';

import { Moon, Sun } from 'lucide-react';
import { IconButton } from './ui/tip';

/** Runs before the first paint, so the page never flashes the wrong theme. */
export const themeScript = `(function(){var d=document.documentElement,t;try{t=localStorage.getItem('stay-or-nay:theme')}catch(e){}
if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.dataset.theme=t})()`;

export function ThemeToggle() {
  const flip = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('stay-or-nay:theme', next);
    } catch {
      // It still switches for this visit.
    }
  };
  return (
    <IconButton label="Light or dark" onClick={flip}>
      <Moon size={19} className="dark:hidden" />
      <Sun size={19} className="hidden dark:block" />
    </IconButton>
  );
}
