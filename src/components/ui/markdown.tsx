import { openUrl } from "@/lib/api"
import { cn } from "@/lib/utils"

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = []
  let rest = text
  let key = 0
  while (rest.length > 0) {
    const codeMatch = rest.match(/^`([^`]+)`/)
    if (codeMatch) {
      tokens.push(
        <code key={key++} className="rounded-sm bg-fill-3 px-1.5 py-0.5 font-mono text-[0.9em] text-fg">
          {codeMatch[1]}
        </code>,
      )
      rest = rest.slice(codeMatch[0].length)
      continue
    }
    const linkMatch = rest.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/)
    if (linkMatch) {
      const [, label, href] = linkMatch
      tokens.push(
        <button
          key={key++}
          type="button"
          onClick={() => void openUrl(href)}
          className="cursor-pointer font-medium text-accent-fg underline underline-offset-2 hover:opacity-85"
        >
          {label}
        </button>,
      )
      rest = rest.slice(linkMatch[0].length)
      continue
    }
    const boldMatch = rest.match(/^\*\*([^*]+)\*\*/)
    if (boldMatch) {
      tokens.push(
        <strong key={key++} className="font-semibold text-fg">
          {boldMatch[1]}
        </strong>,
      )
      rest = rest.slice(boldMatch[0].length)
      continue
    }
    const emMatch = rest.match(/^\*([^*\n]+)\*/)
    if (emMatch) {
      tokens.push(
        <em key={key++} className="italic text-fg-2">
          {emMatch[1]}
        </em>,
      )
      rest = rest.slice(emMatch[0].length)
      continue
    }
    const nextSpecial = rest.slice(1).search(/[`[*\\]/)
    if (nextSpecial < 0) {
      tokens.push(rest)
      break
    }
    tokens.push(rest.slice(0, nextSpecial + 1))
    rest = rest.slice(nextSpecial + 1)
  }
  return tokens
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim())
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n")
  const blocks: React.ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const raw = lines[i]
    const trim = raw.trim()
    if (!trim) {
      i++
      continue
    }
    if (trim.startsWith("```")) {
      const fence = trim.slice(3).trim()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length) i++
      blocks.push(
        <pre key={key++} className="overflow-x-auto rounded-lg border border-line bg-black/35 px-3.5 py-2.5 font-mono text-caption leading-5 text-fg-2">
          {fence && <span className="mb-1 block text-[10px] tracking-wider text-fg-4 uppercase">{fence}</span>}
          <code>{codeLines.join("\n")}</code>
        </pre>,
      )
      continue
    }
    if (/^---+$|^\*\*\*+$/.test(trim)) {
      blocks.push(<hr key={key++} className="border-line" />)
      i++
      continue
    }
    const h = trim.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      const level = h[1].length
      const cls =
        level === 1
          ? "font-display text-lead font-bold text-fg pt-1"
          : level === 2
            ? "font-display text-body font-semibold text-fg pt-1"
            : "text-secondary font-semibold text-fg"
      blocks.push(
        <p key={key++} className={cls}>
          {renderInline(h[2])}
        </p>,
      )
      i++
      continue
    }
    if (trim.startsWith("|") && i + 1 < lines.length && /^\s*\|?\s*[-:| ]+\|[-:| ]*$/.test(lines[i + 1])) {
      const headers = splitRow(trim)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitRow(lines[i]))
        i++
      }
      blocks.push(
        <div key={key++} className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-left text-caption">
            <thead className="border-b border-line bg-fill-2 text-fg">
              <tr>
                {headers.map((head, ci) => (
                  <th key={ci} className="px-3 py-2 font-semibold">{renderInline(head)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70 text-fg-2">
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-3 py-1.5">{renderInline(row[ci] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    if (trim.startsWith(">")) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""))
        i++
      }
      blocks.push(
        <blockquote key={key++} className="border-l-2 border-accent/60 pl-3 text-secondary text-fg-2">
          {quoteLines.map((ql, qi) => (
            <p key={qi}>{renderInline(ql)}</p>
          ))}
        </blockquote>,
      )
      continue
    }
    if (/^[-*+]\s+/.test(trim) || /^\d+\.\s+/.test(trim)) {
      const ordered = /^\d+\.\s+/.test(trim)
      const items: string[] = []
      while (i < lines.length) {
        const cur = lines[i].trim()
        if (ordered && /^\d+\.\s+/.test(cur)) {
          items.push(cur.replace(/^\d+\.\s+/, ""))
          i++
        } else if (!ordered && /^[-*+]\s+/.test(cur)) {
          items.push(cur.replace(/^[-*+]\s+/, ""))
          i++
        } else {
          break
        }
      }
      const ListTag = ordered ? "ol" : "ul"
      blocks.push(
        <ListTag key={key++} className={cn("space-y-1 pl-5 text-secondary text-fg-2", ordered ? "list-decimal" : "list-disc")}>
          {items.map((item, ii) => (
            <li key={ii}>{renderInline(item)}</li>
          ))}
        </ListTag>,
      )
      continue
    }
    const para: string[] = [trim]
    i++
    while (i < lines.length) {
      const next = lines[i].trim()
      if (!next || next.startsWith("#") || next.startsWith("```") || next.startsWith(">") || /^[-*+]\s+/.test(next) || /^\d+\.\s+/.test(next) || next.startsWith("|")) {
        break
      }
      para.push(next)
      i++
    }
    blocks.push(
      <p key={key++} className="text-secondary leading-relaxed text-fg-2">
        {renderInline(para.join(" "))}
      </p>,
    )
  }

  return <div className={cn("space-y-3", className)} data-selectable>{blocks}</div>
}
