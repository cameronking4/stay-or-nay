'use client';

import { Copy, LogOut, Share, Smartphone, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useState, type FormEvent } from 'react';
import { call, problem } from '@/lib/api';
import { LIMITS } from '@/lib/limits';
import { copy, inviteText, share, tripLink } from '@/lib/share';
import { toast } from '@/lib/toast';
import type { Member } from '@/lib/types';
import type { TripApi } from '@/lib/use-trip';
import { Avatar } from './avatar';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Sheet } from './ui/sheet';
import { IconButton } from './ui/tip';

/** Who's in, how far along they are, and how to get more people in. */
export function PartySheet({ api, onClose }: { api: TripApi; onClose: () => void }) {
  const { trip } = api;
  const router = useRouter();
  const me = trip.members.find((member) => member.id === trip.me);
  const owner = trip.ownerId === trip.me;
  const alone = trip.members.length < 2;
  const link = tripLink(trip);
  const [device, setDevice] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  const attempt = async (work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (error) {
      toast(problem(error));
    }
  };

  const leave = () => {
    if (!leaving) return setLeaving(true);
    void attempt(async () => {
      await api.removeMember(trip.me);
      router.push('/');
    });
  };

  if (device) {
    return (
      <Sheet small title="Use another device" onClose={() => setDevice(null)}>
        <div className="pt-1 text-center">
          <QrCode value={device} />
          <p className="mx-auto mt-3.5 max-w-[34ch] text-muted-foreground">
            Scan this with your other phone or laptop. It works once, for 15 minutes. It signs that device in as you, so don't share it.
          </p>
          <Button size="sm" className="mt-3.5" onClick={() => copy(device, 'Link copied')}>
            <Copy size={16} /> Copy link
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet small title={alone ? 'Invite your group' : 'Your group'} onClose={onClose}>
      {!me?.name ? (
        <NameForm api={api} />
      ) : (
        <div className="pt-1 text-center">
          {alone && <QrCode value={link} />}
          <p className="mx-auto mt-3 max-w-[36ch] text-muted-foreground">
            {alone
              ? 'Anyone with this link can join, add homes and swipe. Nobody needs an account.'
              : 'Send the link to anyone else who should have a say.'}
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="primary" className="flex-1" onClick={() => share(inviteText(trip), link)}>
              <Share size={18} /> Share link
            </Button>
            <Button className="px-4" aria-label="Copy link" onClick={() => copy(link, 'Link copied')}>
              <Copy size={18} />
            </Button>
          </div>
        </div>
      )}

      {!alone && (
        <ul className="mt-5 divide-y border-y">
          {trip.members.map((member) => (
            <Person
              key={member.id}
              member={member}
              homes={trip.homes.length}
              you={member.id === trip.me}
              onRemove={
                owner && member.id !== trip.me
                  ? () =>
                      attempt(async () => {
                        await api.removeMember(member.id);
                        toast(`${member.name || 'They'} left the trip`);
                      })
                  : undefined
              }
            />
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap justify-center gap-x-2">
        <Button
          variant="text"
          size="sm"
          onClick={() =>
            attempt(async () => {
              const { code } = await call<{ code: string }>('POST', '/api/me/device');
              setDevice(`${window.location.origin}/me/${code}`);
            })
          }
        >
          <Smartphone size={16} /> Use another device
        </Button>
        {!alone && (
          <Button variant={leaving ? 'danger' : 'text'} size="sm" onClick={leave} onBlur={() => setLeaving(false)}>
            <LogOut size={16} /> {leaving ? 'Tap again to leave' : 'Leave trip'}
          </Button>
        )}
      </div>
    </Sheet>
  );
}

function Person({ member, homes, you, onRemove }: { member: Member; homes: number; you: boolean; onRemove?: () => Promise<void> }) {
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    await onRemove?.();
    setBusy(false);
  };
  const progress = !homes
    ? ''
    : member.voted >= homes
      ? 'Swiped on everything'
      : member.voted
        ? `Swiped ${member.voted} of ${homes}`
        : "Hasn't started";
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar member={member} homes={homes} size={36} />
      <span className="min-w-0 flex-1">
        <b className="block truncate font-semibold">
          {member.name || 'No name yet'}
          {you && <span className="font-normal text-muted-foreground"> (you)</span>}
        </b>
        <span className="block text-[13px] text-muted-foreground">{progress}</span>
      </span>
      {onRemove &&
        (sure ? (
          <Button size="sm" variant="danger" autoFocus disabled={busy} onClick={remove} onBlur={() => !busy && setSure(false)}>
            Remove
          </Button>
        ) : (
          <IconButton label={`Remove ${member.name || 'them'}`} onClick={() => setSure(true)}>
            <X size={17} />
          </IconButton>
        ))}
    </li>
  );
}

function NameForm({ api }: { api: TripApi }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.rename(name.trim());
    } catch (error) {
      toast(problem(error));
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="pt-1">
      <p className="text-muted-foreground">What does your group call you? They'll see it on the invite.</p>
      <div className="mt-3.5 flex gap-2">
        <Input
          autoFocus
          value={name}
          maxLength={LIMITS.userName}
          placeholder="Your name"
          aria-label="Your name"
          autoComplete="given-name"
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" variant="primary" disabled={busy || !name.trim()}>
          Next
        </Button>
      </div>
    </form>
  );
}

export function QrCode({ value }: { value: string }) {
  return (
    <div className="mx-auto w-[min(230px,60vw)] overflow-hidden rounded-[18px] border bg-white p-4">
      <QRCodeSVG value={value} level="M" marginSize={0} title="QR code" className="size-full" />
    </div>
  );
}
