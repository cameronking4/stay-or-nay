import { ChevronDown, ChevronRight, Share, Smartphone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme';
import { iconClass, Tip } from '@/components/ui/tip';
import { UseCaseStart } from '@/components/use-case-start';
import { faqJsonLd } from '@/lib/seo';
import { getUseCase, USE_CASES } from '@/lib/use-cases';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return USE_CASES.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getUseCase(slug);
  if (!page) return { title: 'Not found', robots: { index: false } };
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    alternates: { canonical: `/for/${page.slug}` },
    openGraph: {
      title: `${page.metaTitle} · Stay or Nay`,
      description: page.metaDescription,
      type: 'website',
      url: `/for/${page.slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${page.metaTitle} · Stay or Nay`,
      description: page.metaDescription,
    },
  };
}

export default async function UseCasePage({ params }: Props) {
  const { slug } = await params;
  const page = getUseCase(slug);
  if (!page) notFound();
  const others = USE_CASES.filter((item) => item.slug !== page.slug);

  return (
    <div className="mx-auto flex min-h-dvh max-w-[680px] flex-col px-4 pt-[env(safe-area-inset-top)]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(page.faqs)) }} />
      <header className="-mr-2 flex h-[52px] shrink-0 items-center">
        <Link href="/" className="flex flex-1 items-center gap-2 text-base font-semibold tracking-[-0.015em]">
          <Logo /> Stay or Nay
        </Link>
        <Tip label="Share straight from Airbnb">
          <Link href="/setup" className={iconClass} aria-label="Share straight from Airbnb">
            <Share size={18} />
          </Link>
        </Tip>
        <ThemeToggle />
      </header>

      <main className="flex-1 pt-6 pb-12">
        <p className="text-sm font-medium text-brand-ink">{page.label}</p>
        <h1 className="mt-2 text-[clamp(30px,8vw,44px)] leading-[1.08] tracking-[-0.035em] text-balance">{page.heading}</h1>
        <p className="mt-3 max-w-[48ch] text-base text-pretty text-muted-foreground">{page.lead}</p>

        <div className="mt-7">
          <UseCaseStart />
        </div>

        <section aria-labelledby="why-heading" className="mt-12 border-t pt-10">
          <h2 id="why-heading" className="text-[20px] tracking-[-0.02em]">
            Why groups use Stay or Nay
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {page.highlights.map((item) => (
              <div key={item.title} className="rounded-2xl border bg-card p-4">
                <h3 className="text-[15px] font-semibold tracking-[-0.01em]">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="faq-heading" className="mt-10 border-t pt-10">
          <h2 id="faq-heading" className="text-[20px] tracking-[-0.02em]">
            Questions
          </h2>
          <div className="mt-3 divide-y border-y">
            {page.faqs.map((item) => (
              <details key={item.question} className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium marker:content-none">
                  <span>{item.question}</span>
                  <ChevronDown size={16} className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 pr-6 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="more-heading" className="mt-10 border-t pt-8">
          <h2 id="more-heading" className="text-[16px] font-semibold">
            More trip guides
          </h2>
          <nav aria-label="Other trip guides" className="mt-3 flex flex-wrap gap-2">
            {others.map((item) => (
              <Link
                key={item.slug}
                href={`/for/${item.slug}`}
                className="inline-flex items-center gap-1 rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:bg-muted"
              >
                {item.label}
                <ChevronRight size={14} className="text-faint" />
              </Link>
            ))}
          </nav>
        </section>
      </main>

      <footer className="shrink-0 pt-2 pb-[calc(18px+env(safe-area-inset-bottom))] text-center text-[13px] text-muted-foreground">
        <Link href="/setup" className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <Smartphone size={15} /> Share homes here straight from Airbnb
        </Link>
        <p className="mt-2">Free, no account. Not affiliated with Airbnb.</p>
      </footer>
    </div>
  );
}
