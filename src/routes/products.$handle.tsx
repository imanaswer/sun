import React, { useMemo, useRef, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { toast } from "sonner";
import { getShopifyProductByHandle, getShopifyProducts, pickRelated, createCheckoutUrl, imageVariantLabels, colourOptionName, galleryForColour, imageColour } from "@/lib/shopify";
import { getProductReviews } from "@/lib/api/reviews.functions";
import { useCart } from "@/context/cart-context";
import { SiteNav, SiteFooter } from "@/components/umberlla/sections";
import { RouteLoadError } from "@/components/umberlla/route-error";
import { ProductPending } from "@/components/umberlla/route-pending";
import { StructuredData } from "@/components/StructuredData";
import { canonical, metaDescription, pageMeta, productJsonLd } from "@/lib/seo";
import {
  BrandBand,
  BuyPanelCard,
  OptionSwatches,
  PriceRow,
  ProductGallery,
  ProductTabs,
  ProductSpecs,
  RelatedProducts,
  QuantityStepper,
  RatingSummary,
  StickyBuyBar,
  TaxNote,
  TrustRow,
  useScrolledPast,
} from "@/components/umberlla/product-detail";
import { CaretLeft, ShoppingBag } from "@phosphor-icons/react";

const FALLBACK_IMAGE = "/assets/sun/prod-walkingstick.png";

export const Route = createFileRoute("/products/$handle")({
  loader: async ({ params }) => {
    // The candidate pull doesn't depend on this product's specs, so it rides
    // alongside rather than adding a third serial round-trip.
    // ponytail: first 100 and filter here — Storefront search can't filter on
    // custom metafields. Covers the current 68-product catalogue; paginate if
    // it grows past 100.
    const [product, candidates] = await Promise.all([
      getShopifyProductByHandle(params.handle),
      getShopifyProducts({ first: 100 }).catch(() => []),
    ]);
    if (!product) {
      // notFound() rather than a plain throw: an unknown handle must answer 404,
      // not 500, or crawlers treat a delisted product as a broken server.
      throw notFound();
    }
    // Reviews come from Judge.me and are optional — getProductReviews already
    // swallows its own failures and returns [], so it can't fail the route.
    const reviews = await getProductReviews({ data: { handle: params.handle, perPage: 50 } });
    return { product, reviews, related: pickRelated(product, candidates) };
  },
  head: ({ loaderData }) => {
    const product = loaderData?.product;
    if (!product) return {};
    return {
      meta: pageMeta({
        title: product.title,
        description: metaDescription(
          product.description || `${product.title} from Sun Umbrella. ${product.price}.`,
        ),
        image: product.images[0]?.url,
        type: "product",
      }),
      links: [canonical(`/products/${product.handle}`)],
    };
  },
  pendingComponent: ProductPending,
  component: ProductDetailRoute,
  notFoundComponent: ProductNotFound,
  errorComponent: () => <RouteLoadError title="Couldn't load this umbrella" />,
});

function ProductNotFound() {
  return (
    <div className="u-page u-light">
      <SiteNav />
      <main
        className="flex min-h-[70vh] flex-col items-center justify-center px-5 text-center"
        style={{ backgroundColor: "var(--u-navy)", color: "var(--u-bone)" }}
      >
        <h1 className="u-fun-head text-4xl md:text-6xl" style={{ color: "var(--u-accent-text)" }}>
          Umbrella Not Found
        </h1>
        <p className="mt-4 max-w-[40ch] text-sm" style={{ color: "var(--u-muted)" }}>
          The product you are looking for might have been moved or is currently out of stock.
        </p>
        <Link
          to="/"
          className="u-mono mt-8 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-widest transition-opacity hover:opacity-90"
          style={{ backgroundColor: "var(--u-yellow)", color: "var(--u-ink)" }}
        >
          Back to Store
        </Link>
      </main>
      <div className="u-dark">
        <SiteFooter />
      </div>
    </div>
  );
}

function ProductDetailRoute() {
  const { product, reviews, related } = Route.useLoaderData();
  const { addToCart } = useCart();

  // Option values drive the selection; the variant is derived from them, so a
  // multi-option product can't land on a variant that doesn't exist. Start on
  // the first purchasable variant: the swatches only list in-stock colours, so
  // defaulting to a sold-out one would leave nothing highlighted.
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
    const first = product.variants.find((v) => v.availableForSale) ?? product.variants[0];
    return Object.fromEntries((first?.selectedOptions ?? []).map((option) => [option.name, option.value]));
  });
  const [pickedImage, setPickedImage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isInstantBuying, setIsInstantBuying] = useState(false);

  // The sticky bar shows once the buy panel's buttons scroll out of view.
  const ctaRef = useRef<HTMLDivElement>(null);
  const showStickyBar = useScrolledPast(ctaRef);

  const selectedVariant = useMemo(() => {
    const match = product.variants.find((variant) =>
      variant.selectedOptions.every((option) => selectedOptions[option.name] === option.value)
    );
    return match ?? product.variants[0] ?? null;
  }, [product.variants, selectedOptions]);

  // Photos tagged with a colour in their alt text show only for that colour.
  const colourOption = colourOptionName(product.options);
  const colours = useMemo(
    () => product.options.find((o) => o.name === colourOption)?.values ?? [],
    [product.options, colourOption]
  );
  const selectedColour = colourOption ? selectedOptions[colourOption] : undefined;
  const galleryImages = useMemo(
    () => galleryForColour(product.images, colours, selectedColour, selectedVariant?.image, product.title),
    [product.images, colours, selectedColour, selectedVariant?.image, product.title]
  );

  // Thumbnail names: the alt-text colour tag first, then the variant that uses the photo.
  const imageLabels = useMemo(() => {
    const labels = imageVariantLabels(product.variants);
    for (const img of product.images) {
      const tag = img.altText !== product.title ? imageColour(img.altText, colours) : undefined;
      if (tag) labels[img.url.split("?")[0]] = tag;
    }
    return labels;
  }, [product.variants, product.images, product.title, colours]);

  // An explicit thumbnail click wins; otherwise follow the selected variant.
  const activeImage =
    pickedImage ?? selectedVariant?.image ?? galleryImages[0]?.url ?? FALLBACK_IMAGE;

  // Every price-related figure comes from the same variant, so a colour that
  // costs more can't show the cheapest colour's badge next to its own price.
  const displayPrice = selectedVariant?.price ?? product.price;
  const displayOriginalPrice = selectedVariant?.originalPrice ?? product.originalPrice;
  const displayDiscount = selectedVariant ? selectedVariant.discount : product.discount;
  const displaySavings = selectedVariant ? selectedVariant.savings : product.savings;
  const isSoldOut = !product.availableForSale || !selectedVariant?.availableForSale;

  const handleSelectOption = (name: string, value: string) => {
    setSelectedOptions((current) => ({ ...current, [name]: value }));
    setPickedImage(null);
  };

  const handleAddToCart = () => {
    if (!selectedVariant) return;
    addToCart(
      {
        id: selectedVariant.id,
        title:
          selectedVariant.title && selectedVariant.title !== "Default Title"
            ? `${product.title} (${selectedVariant.title})`
            : product.title,
        handle: product.handle,
        price: selectedVariant.price,
        priceNumeric: selectedVariant.priceNumeric,
        image: activeImage,
      },
      quantity
    );
  };

  const handleBuyNow = async () => {
    if (!selectedVariant) return;
    setIsInstantBuying(true);
    try {
      window.location.href = await createCheckoutUrl(selectedVariant.id, quantity);
    } catch (e) {
      // Used to fail silently: the spinner stopped and the button just looked
      // broken, with nothing to tell the customer what happened.
      console.error("Instant checkout failed:", e);
      toast.error("We couldn't start checkout", {
        description:
          e instanceof Error && e.message
            ? e.message
            : "Please try again in a moment, or add the item to your cart.",
      });
      setIsInstantBuying(false);
    }
  };

  const quantityPicker = (
    <>
      <div className="mt-8 space-y-2.5">
        <span className="u-mono text-xs uppercase tracking-[0.14em]" style={{ color: "var(--u-muted)" }}>
          Quantity
        </span>
        <QuantityStepper quantity={quantity} onChange={setQuantity} />
      </div>
    </>
  );

  const buyActions = (
    <div className="grid gap-4 sm:grid-cols-2">
      <button
        type="button"
        onClick={handleAddToCart}
        disabled={isSoldOut}
        className="u-mono flex cursor-pointer items-center justify-center gap-2 rounded-full py-4 text-xs font-bold uppercase tracking-widest transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        style={{ border: "1px solid var(--u-slate)", color: "var(--u-bone)" }}
      >
        <ShoppingBag size={16} />
        Add to Cart
      </button>

      <button
        type="button"
        onClick={handleBuyNow}
        disabled={isSoldOut || isInstantBuying}
        className="u-mono flex cursor-pointer items-center justify-center gap-2 rounded-full py-4 text-xs font-bold uppercase tracking-widest transition-all hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        style={{ backgroundColor: "var(--u-yellow)", color: "var(--u-ink)" }}
      >
        {isSoldOut ? "Out of Stock" : isInstantBuying ? "Processing…" : "Buy It Now"}
      </button>
    </div>
  );

  return (
    <div className="u-page u-light" style={{ backgroundColor: "var(--u-navy)", color: "var(--u-bone)" }}>
      <StructuredData json={productJsonLd(product)} />
      <SiteNav />

      <main className="mx-auto max-w-[1400px] px-5 py-24 md:px-8 md:py-32">
        <Link
          to="/"
          className="u-mono mb-10 inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] transition-opacity hover:opacity-70"
          style={{ color: "var(--u-muted)" }}
        >
          <CaretLeft size={16} weight="bold" />
          Back to Collections
        </Link>

        {/* A <section> here so SiteNav resolves dark links over this light page. */}
        <section className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="min-w-0 lg:col-span-7">
            <div className="lg:sticky lg:top-28">
              <ProductGallery
                images={galleryImages}
                title={product.title}
                activeUrl={activeImage}
                onSelect={setPickedImage}
                labels={imageLabels}
                video={product.video}
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <BuyPanelCard>
            <span
              className="u-mono self-start rounded px-2.5 py-1 uppercase tracking-[0.18em]"
              style={{
                fontSize: "11px",
                color: isSoldOut ? "var(--u-muted)" : "var(--u-accent-text)",
                border: `1px solid ${isSoldOut ? "var(--u-slate)" : "var(--u-accent-text)"}`,
              }}
            >
              {isSoldOut ? "Out of Stock" : "In Stock"}
            </span>

            <h1
              className="u-fun-head mt-4 text-3xl leading-[1.05] md:text-5xl"
              style={{ color: "var(--u-bone)" }}
            >
              {product.title}
            </h1>

            {product.rating && <RatingSummary rating={product.rating} />}

            <PriceRow
              price={displayPrice}
              originalPrice={displayOriginalPrice}
              discount={displayDiscount}
              savings={displaySavings}
            />

            {/* Colour under the price on every width so phones can see and
                change it without scrolling. Layout follows the original
                storefront: colour, features, then quantity and buttons. */}
            <OptionSwatches
              options={product.options}
              selected={selectedOptions}
              onSelect={handleSelectOption}
            />

            {/* Desktop shows this inside the price block. */}
            <TaxNote className="mt-4 md:hidden" />

            <ProductSpecs specs={product.specs} />

            {quantityPicker}
            <div ref={ctaRef} className="mt-8">{buyActions}</div>

            <TrustRow />
            </BuyPanelCard>
          </div>
        </section>

        <ProductTabs descriptionHtml={product.descriptionHtml} rating={product.rating} reviews={reviews} />

        <RelatedProducts products={related} index="01" />
      </main>

      <BrandBand />

      <StickyBuyBar
        visible={showStickyBar && !isSoldOut}
        image={activeImage}
        title={product.title}
        price={displayPrice}
        originalPrice={displayOriginalPrice}
        disabled={isSoldOut}
        onAddToCart={handleAddToCart}
      />

      <div className="u-dark">
        <SiteFooter />
      </div>
    </div>
  );
}
