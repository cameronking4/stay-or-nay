'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { problem } from '@/lib/api';
import { LIMITS } from '@/lib/limits';
import { toast } from '@/lib/toast';
import type { TripApi } from '@/lib/use-trip';
import { Button } from './ui/button';
import { Field, Input } from './ui/input';
import { Sheet } from './ui/sheet';
import { IconButton } from './ui/tip';

/** The trip's name, dates and size. Dates and guests ride along on every Airbnb link we open. */
export function TripSheet({ api, onClose }: { api: TripApi; onClose: () => void }) {
  const { trip } = api;
  const router = useRouter();
  const [name, setName] = useState(trip.name ?? '');
  const [checkIn, setCheckIn] = useState(trip.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(trip.checkOut ?? '');
  const [guests, setGuests] = useState(trip.guests ?? 0);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.update({ name: name.trim() || null, checkIn: checkIn || null, checkOut: checkOut || null, guests: guests || null });
      onClose();
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!sure) return setSure(true);
    try {
      await api.deleteTrip();
      router.push('/');
    } catch (error) {
      toast(problem(error));
    }
  };

  return (
    <Sheet small title="Your trip" onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 pt-1">
        <Field label="Name">
          <Input value={name} maxLength={LIMITS.tripName} placeholder={trip.title} onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="Check in">
            <Input type="date" value={checkIn} max={checkOut || undefined} onChange={(event) => setCheckIn(event.target.value)} />
          </Field>
          <Field label="Check out">
            <Input type="date" value={checkOut} min={checkIn || undefined} onChange={(event) => setCheckOut(event.target.value)} />
          </Field>
        </div>
        <div className="flex items-center">
          <span className="flex-1 text-sm text-muted-foreground" id="guests">
            Guests
          </span>
          <IconButton label="One fewer" disabled={guests < 1} onClick={() => setGuests(guests - 1)}>
            <Minus size={18} />
          </IconButton>
          <output aria-labelledby="guests" className="w-9 text-center text-base font-semibold tabular-nums">
            {guests || 'Any'}
          </output>
          <IconButton label="One more" disabled={guests >= LIMITS.guests} onClick={() => setGuests(guests + 1)}>
            <Plus size={18} />
          </IconButton>
        </div>
        <Button type="submit" variant="primary" disabled={busy}>
          Save
        </Button>
        <Button variant={sure ? 'danger' : 'text'} size="sm" className="justify-self-center" onClick={remove} onBlur={() => setSure(false)}>
          <Trash2 size={15} /> {sure ? 'Tap again to delete it for everyone' : 'Delete trip'}
        </Button>
      </form>
    </Sheet>
  );
}
