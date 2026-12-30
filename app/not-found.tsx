import Link from 'next/link';
import { button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="shell items-center justify-center px-6 text-center">
      <h1 className="text-[30px] tracking-[-0.035em]">Nothing here</h1>
      <p className="mt-2.5 max-w-[34ch] text-muted-foreground">
        That trip doesn't exist, or it was deleted. If someone sent you the link, ask them to send it again.
      </p>
      <Link href="/" className={`mt-6 ${button({ variant: 'primary' })}`}>
        Start a trip
      </Link>
    </main>
  );
}
