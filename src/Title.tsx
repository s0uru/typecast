export function Title({ text }: { text: string }) {
  return (
    <h1 aria-label={text}>
      {[...text].map((letter, index) => (
        <span key={index} aria-hidden="true" style={{ animationDelay: `${500 + index * 95}ms` }}>
          {letter}
        </span>
      ))}
    </h1>
  )
}
