import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));

/** "1 home", "3 homes". */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Airbnb resizes its own photos, so ask for about the size we show. Demo photos are local files. */
export const photo = (url: string, width: 240 | 480 | 720 | 960 | 1200) => (url.startsWith('/') ? url : `${url}?im_w=${width}`);
