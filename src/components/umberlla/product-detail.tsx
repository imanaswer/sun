import React, { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CaretLeft, CaretRight, Medal, Play, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from "@phosphor-icons/react";
import { specIcon } from "@/components/umberlla/spec-icons";
import type { ProductSpec, ShopifyProduct, ShopifyProductDetail } from "@/lib/shopify";
import { ProductCard } from "@/components/umberlla/collection";
import type { ProductReview } from "@/lib/api/reviews.functions";

/**
 * Presentational pieces of the product detail page. The route owns the data and
 * the cart/checkout handlers; everything here is props in, markup out.
 */

/* ---------------------------------------------------------------- rating --- */

/**
 * Five outline stars with a filled copy clipped to the score, so 4.52 reads as
 * four and a half rather than being rounded to a whole star.
 */
export function RatingStars({ value, size = 16 }: { value: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  const row = (weight: "regular" | "fill") => (
    // w-max + shrink-0: the fill row lives in a box clipped to pct%, and
    // without these the stars squeeze to fit it and drift off the outlines.
    <div className="flex w-max gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} size={size} weight={weight} className="shrink-0" style={{ color: "var(--u-yellow)" }} />
      ))}
    </div>
  );

  return (
    <div className="relative inline-block shrink-0" aria-hidden="true">
      {row("regular")}
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${pct}%` }}>
        {row("fill")}
      </div>
    </div>
  );
}

export function RatingSummary({ rating }: { rating: { value: number; count: number } }) {
  return (
    <div
      className="mt-3 flex items-center gap-2.5"
      aria-label={`Rated ${rating.value.toFixed(1)} out of 5 from ${rating.count} reviews`}
    >
      <RatingStars value={rating.value} />
      <span className="u-mono text-xs" style={{ color: "var(--u-bone)" }}>
        {rating.value.toFixed(1)}
      </span>
      <span className="u-mono text-xs" style={{ color: "var(--u-muted)" }}>
        · {rating.count} {rating.count === 1 ? "review" : "reviews"}
      </span>
    </div>
  );
}

/* --------------------------------------------------------------- gallery --- */

export function ProductGallery({
  images,
  title,
  activeUrl,
  onSelect,
  labels = {},
  video,
}: {
  images: ShopifyProductDetail["images"];
  title: string;
  activeUrl: string;
  onSelect: (url: string) => void;
  /** Colour name per photo URL (no query string), shown under its thumbnail. */
  labels?: Record<string, string>;
  /** Shown as the last slide. Kept local so the cart never gets an MP4 as its photo. */
  video?: ShopifyProductDetail["video"];
}) {
  const [playing, setPlaying] = useState(false);
  // A variant switch picks a new photo; show it rather than keep the video up.
  useEffect(() => setPlaying(false), [activeUrl]);
  const count = images.length + (video ? 1 : 0);
  const hasThumbs = count > 1;
  const index = playing ? images.length : Math.max(0, images.findIndex((img) => img.url === activeUrl));
  const show = (i: number) => {
    if (video && i === images.length) return setPlaying(true);
    setPlaying(false);
    onSelect(images[i].url);
  };
  const step = (delta: number) => show((index + delta + count) % count);

  return (
    // Desktop: cap width by viewport height so the square stage plus the
    // thumbnail row fit under the sticky top offset on a laptop screen.
    <div className="mx-auto flex w-full flex-col gap-4 lg:max-w-[min(100%,calc(100svh-15rem))]">
      {/* Square white stage, as on the original storefront. Contain, not
          cover: cover cropped the canopy tips off the landscape shots. The
          shots are on white, so the stage reads as one picture edge to edge. */}
      <div
        className="relative aspect-square w-full overflow-hidden rounded-[28px]"
        style={{ border: "1px solid var(--u-slate)", background: "white" }}
      >
        {playing && video ? (
          <video
            src={video.url}
            poster={video.poster}
            className="h-full w-full object-contain"
            controls
            autoPlay
            muted
            loop
            playsInline
          />
        ) : (
          <img src={activeUrl} alt={title} className="h-full w-full object-contain" width={900} height={900} />
        )}
        {hasThumbs && (
          <>
            <GalleryArrow side="left" onClick={() => step(-1)} />
            <GalleryArrow side="right" onClick={() => step(1)} />
          </>
        )}
      </div>

      {hasThumbs && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {images.map((img, i) => {
            const isActive = !playing && activeUrl === img.url;
            const label = labels[img.url.split("?")[0]];
            return (
              <div key={img.url} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={`View image: ${img.altText}`}
                aria-current={isActive}
                className="h-[68px] w-[68px] shrink-0 cursor-pointer overflow-hidden rounded-xl transition-all"
                style={{
                  background: "white",
                  border: `2px solid ${isActive ? "var(--u-yellow)" : "var(--u-slate)"}`,
                  opacity: isActive ? 1 : 0.6,
                }}
              >
                <img src={img.url} alt="" className="h-full w-full object-contain" />
              </button>
              {label && (
                <span
                  className="w-full text-center text-[11px] leading-tight"
                  style={{ color: isActive ? "var(--u-bone)" : "var(--u-muted)", fontWeight: isActive ? 600 : 400 }}
                >
                  {label}
                </span>
              )}
              </div>
            );
          })}
          {video && (
            <div className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => show(images.length)}
                aria-label="Play product video"
                aria-current={playing}
                className="relative flex h-[68px] w-[68px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl transition-all"
                style={{
                  background: "white",
                  border: `2px solid ${playing ? "var(--u-yellow)" : "var(--u-slate)"}`,
                  opacity: playing ? 1 : 0.6,
                }}
              >
                {video.poster && <img src={video.poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white">
                  <Play size={14} weight="fill" />
                </span>
              </button>
              <span className="w-full text-center text-[11px] leading-tight" style={{ color: playing ? "var(--u-bone)" : "var(--u-muted)" }}>
                Video
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GalleryArrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? CaretLeft : CaretRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous image" : "Next image"}
      className={`absolute top-1/2 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full shadow-md transition-transform active:scale-95 ${side === "left" ? "left-3" : "right-3"}`}
      style={{ backgroundColor: "white", color: "var(--u-ink)", border: "1px solid var(--u-slate)" }}
    >
      <Icon size={18} weight="bold" />
    </button>
  );
}

/* -------------------------------------------------------------- sections --- */

/**
 * Numbered section rule, echoing the numbering already used in the mobile nav.
 * It gives the lower half of the page a spine the old layout never had.
 */
export function SectionHeading({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex items-center gap-5">
      <span className="u-mono text-xs" style={{ color: "var(--u-accent-text)" }}>
        {index}
      </span>
      <h2 className="u-fun-head text-2xl md:text-3xl" style={{ color: "var(--u-bone)" }}>
        {title}
      </h2>
      <span className="h-px flex-1" style={{ backgroundColor: "var(--u-slate)" }} />
    </div>
  );
}

/* ------------------------------------------------------------ buy panel --- */

/** Raised card for the buy column, so it has weight instead of floating. */
export function BuyPanelCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-[28px] p-5 md:p-9"
      style={{ border: "1px solid var(--u-slate)", background: "var(--u-card)" }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------ brand band --- */

/**
 * Closing band. It anchors the foot of the page on every product, including the
 * ones with no specs, rating or extra images to fill it.
 */
export function BrandBand() {
  return (
    <section
      className="mt-8 px-5 py-16 text-center md:py-20"
      style={{ backgroundColor: "var(--u-yellow)", color: "var(--u-ink)" }}
    >
      <p className="u-mono text-[11px] uppercase tracking-[0.22em]">100+ years</p>
      <p className="u-fun-head mx-auto mt-4 max-w-[22ch] text-3xl leading-[1.05] md:text-5xl">
        Built to be already in your hand when the monsoon turns.
      </p>
      <Link
        to="/"
        className="u-mono mt-8 inline-block rounded-full px-7 py-3.5 text-xs font-bold uppercase tracking-widest transition-opacity hover:opacity-90"
        style={{ backgroundColor: "var(--u-ink)", color: "var(--u-yellow)" }}
      >
        Shop all umbrellas
      </Link>
    </section>
  );
}

/* ----------------------------------------------------------------- trust --- */

/**
 * Three claims that hold for every product, so the buy column has a floor even
 * on a listing with no metafields. All three are Sun Umbrella's own: free
 * delivery and the heritage line are on the live storefront, and checkout is
 * Shopify's.
 */
const TRUST_ITEMS = [
  { Icon: Truck, label: "Free delivery", detail: "Across India" },
  { Icon: ShieldCheck, label: "Secure checkout", detail: "via Shopify" },
  { Icon: Medal, label: "Heritage", detail: "100+ years" },
];

export function TrustRow() {
  return (
    <ul className="mt-8 grid gap-4 border-t pt-7 sm:grid-cols-3" style={{ borderTopColor: "var(--u-slate)" }}>
      {TRUST_ITEMS.map(({ Icon, label, detail }) => (
        <li key={label} className="flex items-start gap-3">
          <Icon size={19} weight="regular" style={{ color: "var(--u-accent-text)", flexShrink: 0 }} />
          <div className="min-w-0">
            <div className="text-xs leading-tight font-semibold" style={{ color: "var(--u-bone)" }}>
              {label}
            </div>
            <div className="u-mono text-[10px]" style={{ color: "var(--u-muted)" }}>
              {detail}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------------- specs --- */

export function ProductSpecs({ specs }: { specs: ProductSpec[] }) {
  if (specs.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="u-fun-head text-xl" style={{ color: "var(--u-bone)" }}>
        Features
      </h2>
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {specs.map((spec) => {
          const SpecIcon = specIcon(spec.key);
          return (
          <div
            key={spec.key}
            // justify-center: the three descriptive specs have no icon, so
            // without it their text sits high against the measured tiles beside them.
            className="flex flex-col items-center justify-center rounded-2xl px-2 py-5 text-center transition-colors"
            style={{ border: "1px solid var(--u-slate)", background: "var(--u-card)" }}
          >
            {SpecIcon && (
              <span className="inline-flex" style={{ color: "var(--u-accent-text)" }}>
                <SpecIcon size={30} />
              </span>
            )}
            <div
              className={`u-mono text-[10px] uppercase tracking-[0.16em] ${SpecIcon ? "mt-3" : ""}`}
              style={{ color: "var(--u-accent-text)" }}
            >
              {spec.label}
            </div>
            <div className="mt-2 text-xs leading-snug font-semibold sm:text-sm" style={{ color: "var(--u-bone)" }}>
              {spec.value}
            </div>
          </div>
          );
        })}
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- reviews --- */

function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return "";
  // Fixed locale: a date formatted in the visitor's locale would differ between
  // the SSR render and hydration and trip a React mismatch.
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function ProductReviews({
  rating,
  reviews,
}: {
  rating?: { value: number; count: number };
  reviews: ProductReview[];
}) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <span />
        {rating && (
          <div className="flex items-center gap-3">
            <span className="u-fun-head text-3xl" style={{ color: "var(--u-accent-text)" }}>
              {rating.value.toFixed(1)}
            </span>
            <div>
              <RatingStars value={rating.value} size={14} />
              <div className="u-mono text-[11px]" style={{ color: "var(--u-muted)" }}>
                {rating.count} {rating.count === 1 ? "review" : "reviews"}
              </div>
            </div>
          </div>
        )}
      </div>

      {reviews.length > 0 ? (
        <ul className="mt-8 grid gap-6 md:grid-cols-2">
          {reviews.map((review) => (
            <li
              key={review.id}
              className="rounded-2xl p-6"
              style={{ border: "1px solid var(--u-slate)", backgroundColor: "var(--u-well)" }}
            >
              <RatingStars value={review.rating} size={13} />
              {review.title && (
                <h3 className="mt-3 text-sm font-semibold" style={{ color: "var(--u-bone)" }}>
                  {review.title}
                </h3>
              )}
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--u-bone)" }}>
                {review.body}
              </p>
              <div className="u-mono mt-4 text-[11px] uppercase tracking-[0.12em]" style={{ color: "var(--u-muted)" }}>
                {review.reviewerName} · {formatReviewDate(review.createdAt)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm" style={{ color: "var(--u-muted)" }}>
          {rating
            ? `Rated ${rating.value.toFixed(1)} out of 5 by ${rating.count} buyers.`
            : "No reviews yet."}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ tabs --- */

/** Description and reviews as two tabs, as on the original storefront. */
export function ProductTabs({
  descriptionHtml,
  rating,
  reviews,
}: {
  descriptionHtml?: string;
  rating?: { value: number; count: number };
  reviews: ProductReview[];
}) {
  const tabs = [
    descriptionHtml ? { id: "features", label: "Special Features" } : null,
    { id: "reviews", label: "Customer Reviews" },
  ].filter((t) => t !== null);
  const [active, setActive] = useState(tabs[0].id);

  return (
    <section className="mt-16 md:mt-24">
      <div role="tablist" className="inline-flex gap-1 rounded-full p-1" style={{ border: "1px solid var(--u-slate)" }}>
        {tabs.map((tab) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(tab.id)}
              className="u-mono cursor-pointer rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-widest transition-colors"
              style={
                selected
                  ? { backgroundColor: "var(--u-yellow)", color: "var(--u-ink)" }
                  : { color: "var(--u-muted)" }
              }
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="mt-8">
        {active === "features" && descriptionHtml ? (
          <div
            className="prose prose-invert max-w-none text-sm leading-[1.85] lg:columns-2 lg:gap-16 [&_h1,&_h2,&_h3,&_h4,&_strong]:break-after-avoid"
            style={{ color: "var(--u-bone)" }}
            dangerouslySetInnerHTML={{ __html: descriptionHtml }}
          />
        ) : (
          <ProductReviews rating={rating} reviews={reviews} />
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------- buy panel --- */

export function QuantityStepper({
  quantity,
  onChange,
}: {
  quantity: number;
  onChange: (next: number) => void;
}) {
  return (
    <div
      className="flex w-fit items-center rounded-full px-2.5 py-1"
      style={{ border: "1px solid var(--u-slate)", backgroundColor: "rgba(0,0,0,0.25)" }}
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(1, quantity - 1))}
        disabled={quantity <= 1}
        className="cursor-pointer p-1 transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Decrease quantity"
      >
        <Minus size={14} weight="bold" />
      </button>
      <span className="u-mono w-12 px-4 text-center text-sm font-semibold">{quantity}</span>
      <button
        type="button"
        onClick={() => onChange(quantity + 1)}
        className="cursor-pointer p-1 transition-opacity hover:opacity-70"
        aria-label="Increase quantity"
      >
        <Plus size={14} weight="bold" />
      </button>
    </div>
  );
}

export function OptionSwatches({
  options,
  selected,
  onSelect,
}: {
  options: ShopifyProductDetail["options"];
  selected: Record<string, string>;
  onSelect: (name: string, value: string) => void;
}) {
  if (options.length === 0) return null;

  return (
    <div className="mt-6 space-y-5 md:mt-8">
      {options.map((option) => (
        <div key={option.name} className="space-y-2.5">
          <span className="u-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--u-muted)" }}>
            {option.name}
          </span>
          <div className="flex flex-wrap gap-2">
            {option.values.map((value) => {
              const isActive = selected[option.name] === value;
              const isSoldOut = option.soldOut.includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onSelect(option.name, value)}
                  disabled={isSoldOut}
                  aria-pressed={isActive}
                  aria-label={isSoldOut ? `${value}, out of stock` : undefined}
                  title={isSoldOut ? "Out of stock" : undefined}
                  className="u-mono cursor-pointer rounded-full px-3 py-2 text-xs transition-all disabled:cursor-not-allowed disabled:line-through disabled:opacity-45 md:px-4"
                  style={
                    isActive
                      ? {
                          backgroundColor: "var(--u-yellow)",
                          color: "var(--u-ink)",
                          border: "1px solid var(--u-yellow)",
                          fontWeight: 600,
                        }
                      : {
                          border: `1px ${isSoldOut ? "dashed" : "solid"} var(--u-slate)`,
                          color: isSoldOut ? "var(--u-muted)" : "var(--u-bone)",
                        }
                  }
                >
                  {value}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Price footnotes. On mobile these render under the Add to Cart button instead
 * of inside the price block: there they sat between the price and the variant
 * picker, which is the gap that pushed the picker off the first screen.
 */
export function TaxNote({ className = "" }: { className?: string }) {
  return (
    <div className={`u-mono space-y-1.5 text-[11px] ${className}`} style={{ color: "var(--u-muted)" }}>
      <div>Price inclusive of all taxes</div>
      <div>Delivery charges: Free delivery</div>
    </div>
  );
}

export function PriceRow({
  price,
  originalPrice,
  discount,
  savings,
}: {
  price: string;
  originalPrice?: string;
  discount?: string;
  savings?: string;
}) {
  return (
    <div className="mt-6 border-b pb-6" style={{ borderBottomColor: "var(--u-slate)" }}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <span className="u-mono text-3xl font-bold" style={{ color: "var(--u-price)" }}>
          {price}
        </span>
        {originalPrice && (
          <span className="u-mono text-base line-through" style={{ color: "var(--u-muted)" }}>
            {originalPrice}
          </span>
        )}
        {discount && (
          <span
            className="u-mono rounded px-2 py-1 text-[11px] font-bold"
            style={{ backgroundColor: "var(--u-yellow)", color: "var(--u-ink)" }}
          >
            {discount}
          </span>
        )}
      </div>
      {savings && (
        <div className="u-mono mt-2.5 text-xs" style={{ color: "var(--u-bone)" }}>
          You save {savings}
        </div>
      )}
      <TaxNote className="mt-4 hidden md:block" />
    </div>
  );
}

/* ------------------------------------------------------- related rail --- */

/**
 * Umbrellas matching this one on open diameter or frame, in a horizontal rail.
 * Each card repeats those two parameters so the comparison is on the card
 * rather than one tab away.
 */
export function RelatedProducts({ products, index }: { products: ShopifyProduct[]; index: string }) {
  if (products.length === 0) return null;

  return (
    <section className="mt-24 md:mt-32">
      <SectionHeading index={index} title="Related Umbrellas" />
      <p className="u-mono mt-4 text-xs uppercase tracking-[0.14em]" style={{ color: "var(--u-muted)" }}>
        Matched on open size and frame
      </p>
      <div
        role="region"
        aria-label="Related umbrellas"
        tabIndex={0}
        className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product) => (
          <div key={product.handle} className="w-[260px] shrink-0 snap-start">
            <ProductCard product={product} specs={product.specs} />
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------- sticky buy bar --- */

/**
 * Mobile add-to-cart bar. It appears only once the real CTA row has scrolled
 * out of view, so the two are never on screen competing with each other.
 */
export function StickyBuyBar({
  visible,
  image,
  title,
  price,
  originalPrice,
  disabled,
  onAddToCart,
}: {
  visible: boolean;
  image: string;
  title: string;
  price: string;
  originalPrice?: string;
  disabled: boolean;
  onAddToCart: () => void;
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 transition-all duration-300 lg:hidden"
      style={{
        transform: visible ? "translateY(0)" : "translateY(120%)",
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
      }}
      aria-hidden={!visible}
    >
      <div
        className="flex items-center gap-3 rounded-2xl p-2.5 shadow-2xl"
        style={{ backgroundColor: "var(--u-well)", border: "1px solid var(--u-slate)" }}
      >
        <img
          src={image}
          alt=""
          className="h-11 w-11 shrink-0 rounded-lg bg-white object-contain p-1"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold" style={{ color: "var(--u-bone)" }}>
            {title}
          </div>
          <div className="u-mono flex items-baseline gap-2 text-xs" style={{ color: "var(--u-price)" }}>
            {price}
            {originalPrice && (
              <span className="line-through" style={{ color: "var(--u-muted)" }}>
                {originalPrice}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onAddToCart}
          disabled={disabled}
          className="u-mono shrink-0 cursor-pointer rounded-xl px-4 py-3 text-[11px] font-bold uppercase tracking-widest transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          style={{ backgroundColor: "var(--u-yellow)", color: "var(--u-ink)" }}
        >
          <ShoppingBag size={15} className="inline" /> Add
        </button>
      </div>
    </div>
  );
}

/** True once `ref`'s element has scrolled out of view. */
export function useScrolledPast(ref: React.RefObject<HTMLElement | null>): boolean {
  const [past, setPast] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return past;
}
