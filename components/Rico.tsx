/** Text with [links](address) and **the 112**, which is the only thing in bold and can be called. */
export function Rico({ texto }: { texto: string }) {
  return texto.split(/(\[[^\]]+\]\([^)]+\)|\*\*112\*\*)/).map((p, i) => {
    if (p === '**112**') return <a key={i} className="emerxencia" href="tel:112">112</a>
    const [, nome, href] = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/) ?? []
    return href ? <a key={i} href={href}>{nome}</a> : p
  })
}
