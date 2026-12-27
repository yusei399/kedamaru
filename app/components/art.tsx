import Image from "next/image";
import Link from "next/link";
import { backgrounds, levels, shortPhoto, yen, type Product } from "@/lib/model";

export function isGeneratedPreview(src?: string) {
  return src?.startsWith("/art/generated-kits/") ?? false;
}

export function Art({ src, alt = "", className = "", priority = false }: {
  src?: string | null; alt?: string; className?: string; priority?: boolean;
}) {
  if (!src) return <span className={`art-placeholder ${className}`}>
    {alt && <span>写真準備中</span>}
  </span>;
  const imageClass = isGeneratedPreview(src) ? `generated-kit-preview ${className}` : className;
  return <Image className={imageClass} src={src} alt={alt} width={600} height={600} preload={priority} unoptimized />;
}

export function Logo() {
  return <Link href="/" className="logo" aria-label="kedamaru ホーム">
    <Art src="/art/logo.webp" alt="kedamaru" />
  </Link>;
}

export function YarnBall({ color }: { color?: string }) {
  return <span className="yarn-ball" style={color ? { backgroundColor: color } : undefined} aria-hidden="true" />;
}

export function Difficulty({ level }: { level: number }) {
  return <span className="difficulty" role="img" aria-label={levels[level - 1]}>
    {[1, 2, 3].map(item => <YarnBall key={item} color={item <= level ? "var(--berry)" : "#d8d5e0"} />)}
  </span>;
}

export function ProductCard({ product, link = true }: { product: Product; link?: boolean }) {
  const contents = <>
    <div className="card-picture" style={{ background: backgrounds[product.background as keyof typeof backgrounds] }}>
      <Art src={shortPhoto(product)} alt={product.name} />
    </div>
    <strong>{product.name}</strong>
    <span className="product-meta"><Difficulty level={product.level} /> 約{product.hours}時間</span>
    <b>{yen(product.price)}</b>
  </>;
  return link ? <Link className="product-card" href={`/kits/${product.id}`}>{contents}</Link>
    : <div className="product-card">{contents}</div>;
}

export function ProductGrid({ products, columns = 4 }: { products: Product[]; columns?: number }) {
  return <div className={`product-grid cols-${columns}`}>{products.map(product =>
    <ProductCard product={product} key={product.id} />)}</div>;
}
