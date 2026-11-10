/**
 * Petit rendu Markdown sûr pour les réponses du LLM (portage de static/markdown.js).
 * Le texte est échappé AVANT toute mise en forme : aucun HTML venant du modèle n'est interprété.
 * Couvre : titres, listes (puces / numérotées), citations, tableaux, séparateurs (---), blocs de code, `code`,
 * **gras**, *italique*, et les sauts de ligne <br> que les modèles placent dans les cellules de tableau.
 */

export function escapeHtml(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function renderInline(text: string): string {
  return escapeHtml(text)
    .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\*)/g, "$1<em>$2</em>");
}

/** Ligne de séparation d’un tableau : « |---|:---:| ». */
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
/** Séparateur horizontal : « --- », « *** » ou « ___ ». */
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

/** Tableau Markdown (« | a | b | » puis « |---|---| ») → tableau HTML, défilant sur petit écran. */
function renderTable(rows: string[]): string {
  const hasHeader = rows.length > 1 && TABLE_SEPARATOR.test(rows[1]);
  const header = hasHeader ? tableCells(rows[0]) : null;
  const body = rows
    .slice(hasHeader ? 2 : 0)
    .filter((row) => !TABLE_SEPARATOR.test(row))
    .map(tableCells);
  const width = Math.max(header?.length ?? 0, ...body.map((cells) => cells.length));
  const cells = (row: string[], tag: "th" | "td") =>
    Array.from({ length: width }, (_, i) => `<${tag}>${renderInline(row[i] ?? "")}</${tag}>`).join("");
  return [
    '<div class="md-table"><table>',
    header ? `<thead><tr>${cells(header, "th")}</tr></thead>` : "",
    `<tbody>${body.map((row) => `<tr>${cells(row, "td")}</tr>`).join("")}</tbody>`,
    "</table></div>",
  ].join("");
}

export function renderMarkdown(source: string): string {
  const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
  const html: string[] = [];
  let list: "ul" | "ol" | null = null;
  let paragraph: string[] = [];
  let inCode = false;
  let code: string[] = [];
  let table: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${paragraph.map(renderInline).join("<br>")}</p>`);
      paragraph = [];
    }
  };
  const closeList = () => {
    if (list) {
      html.push(`</${list}>`);
      list = null;
    }
  };
  const flushTable = () => {
    if (table.length) {
      html.push(renderTable(table));
      table = [];
    }
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      flushTable();
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
        code = [];
        inCode = false;
      } else {
        flushParagraph();
        closeList();
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    if (/^\s*\|/.test(line)) {
      flushParagraph();
      closeList();
      table.push(line);
      continue;
    }
    flushTable();

    const heading = line.match(/^\s*(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const quote = line.match(/^\s*>\s?(.*)$/);

    if (RULE.test(line)) {
      flushParagraph();
      closeList();
      html.push("<hr>");
    } else if (!line.trim()) {
      // Une ligne vide ne ferme pas la liste : « 1. … ⏎⏎ 2. … » reste une seule liste numérotée.
      flushParagraph();
    } else if (heading) {
      flushParagraph();
      closeList();
      const level = Math.min(heading[1].length + 2, 6); // h3..h6 : reste discret dans une bulle
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
    } else if (bullet || ordered) {
      flushParagraph();
      const type = bullet ? "ul" : "ol";
      if (list !== type) {
        closeList();
        html.push(`<${type}>`);
        list = type;
      }
      html.push(`<li>${renderInline((bullet || ordered)![1])}</li>`);
    } else if (quote) {
      flushParagraph();
      closeList();
      html.push(`<blockquote>${renderInline(quote[1])}</blockquote>`);
    } else {
      closeList();
      paragraph.push(line);
    }
  }

  if (inCode) html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
  flushTable();
  flushParagraph();
  closeList();
  return html.join("");
}

/** Version texte brut (pour la bulle de l'avatar et la synthèse vocale). */
export function stripMarkdown(source: string): string {
  return String(source || "")
    .replace(/```[\s\S]*?```/g, " ")
    .split("\n")
    .filter((line) => !TABLE_SEPARATOR.test(line) && !RULE.test(line))
    .map((line) => (/^\s*\|/.test(line) ? tableCells(line).join(" · ") : line))
    .join("\n")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1$2");
}
