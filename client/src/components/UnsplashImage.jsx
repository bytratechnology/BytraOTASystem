export default function UnsplashImage({ src, alt, className, loading = 'lazy', credit, creditUrl }) {
  return (
    <figure className={`unsplash-wrap ${className || ''}`.trim()}>
      <img src={src} alt={alt} className="unsplash-img" loading={loading} decoding="async" />
      {credit && (
        <figcaption className="unsplash-credit">
          <a href={creditUrl || 'https://unsplash.com'} target="_blank" rel="noreferrer">
            {credit}
          </a>
        </figcaption>
      )}
    </figure>
  )
}
