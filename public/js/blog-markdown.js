const entities = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const escape = value => value.replace(/[&<>"']/g, char => entities[char]);

function inline(text, images) {
  const pattern = /(!?)\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;
  let result = '', offset = 0;
  for (const match of text.matchAll(pattern)) {
    const [token, image, label, destination, bold, italic] = match;
    result += escape(text.slice(offset, match.index));
    offset = match.index + token.length;
    if (bold || italic) {
      const tag = bold ? 'strong' : 'em';
      result += '<' + tag + '>' + escape(bold || italic) + '</' + tag + '>';
    } else if (image) {
      const metadata = images.get(destination);
      if (metadata && /^\/api\/media\/file\/blog\/[1-9]\d*\/[a-f0-9-]{36}\.(?:jpg|webp)$/.test(destination)) result += '<figure><img src="' + escape(destination) + '" alt="' + escape(metadata.alt || label) +
        '" loading="lazy">' + (metadata.legenda ? '<figcaption>' + escape(metadata.legenda) + '</figcaption>' : '') + '</figure>';
      else result += escape(label);
    } else if (/^(?:https?:\/\/[^/\\\s]+|\/(?![/\\]))/i.test(destination) && !/[\\\u0000-\u001f]/.test(destination)) {
      const external = /^https?:\/\//i.test(destination) ? ' target="_blank" rel="noopener"' : '';
      result += '<a href="' + escape(destination) + '"' + external + '>' + escape(label) + '</a>';
    } else result += escape(label);
  }
  return result + escape(text.slice(offset));
}

export function renderMarkdown(markdown, images = new Map()) {
  const render = text => inline(text, images);
  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
  return markdown.trim().split(/\r?\n\s*\r?\n/).filter(Boolean).map(block => {
    const lines = block.split(/\r?\n/);
    const heading = /^(#{2,3}) (.+)$/.exec(block);
    if (heading) return '<h' + heading[1].length + '>' + render(heading[2]) + '</h' + heading[1].length + '>';
    if (lines.every(line => /^[-*] /.test(line)) || lines.every(line => /^\d+\. /.test(line))) {
      const tag = /^\d/.test(lines[0]) ? 'ol' : 'ul';
      return '<' + tag + '>' + lines.map(line => '<li>' + render(line.replace(/^(?:[-*]|\d+\.) /, '')) + '</li>').join('') + '</' + tag + '>';
    }
    if (lines.every(line => /^> /.test(line))) return '<blockquote>' + render(lines.map(line => line.slice(2)).join(' ')) + '</blockquote>';
    if (lines.length > 1 && lines[0].includes('|') && cells(lines[1]).every(cell => /^:?-{3,}:?$/.test(cell))) {
      const row = (line, tag) => '<tr>' + cells(line).map(cell => '<' + tag + '>' + render(cell) + '</' + tag + '>').join('') + '</tr>';
      return '<table><thead>' + row(lines[0], 'th') + '</thead><tbody>' + lines.slice(2).map(line => row(line, 'td')).join('') + '</tbody></table>';
    }
    const text = lines.join(' ');
    if (/^!\[[^\]]+\]\([^\s)]+\)$/.test(text)) return render(text);
    return '<p>' + render(text) + '</p>';
  }).join('\n');
}
