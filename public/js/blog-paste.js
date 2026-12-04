// Convert only supported clipboard elements. The server still renders and validates Markdown.
export const safeBlogLink = value => /^(?:https?:\/\/[^/\\\s]+|\/(?![/\\]))/i.test(value)
  && !/[\s()\\\u0000-\u001f]/.test(value);

export const escapeBlogText = value => value.replace(/[\\*#>\[\]!|]/g,char=>'\\'+char)
  .replace(/^(\s*)([-+])(?=\s)/,'$1\\$2').replace(/^(\s*\d+)\.(?=\s)/,'$1\\.');

export function clipboardMarkdown(html, images, document) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const imageByUrl = new Map(images.map(image => [image.url,image]));
  const oneLine = value => value.replace(/\s+/g,' ').trim();
  const label = value => oneLine(value).replace(/[\[\]]/g,'');
  function children(node) { return [...node.childNodes].map(convert).join(''); }
  function convert(node) {
    if (node.nodeType === 3) return escapeBlogText(node.nodeValue.replace(/[\r\n]+/g,' '));
    if (node.nodeType !== 1) return '';
    const tag = node.tagName;
    if (['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','SVG','MATH','FIGCAPTION','NOSCRIPT'].includes(tag)) return '';
    if (tag === 'IMG') {
      const url = node.getAttribute('src');
      const image = imageByUrl.get(url);
      const alt = label(image?.alt || node.getAttribute('alt') || '');
      return image && alt ? '\n\n![' + alt + '](' + url + ')\n\n' : '';
    }
    if (tag === 'UL' || tag === 'OL') {
      const items = [...node.children].filter(item => item.tagName === 'LI');
      return '\n\n' + items.map((item,index) => (tag === 'UL' ? '- ' : (index + 1) + '. ') + oneLine(children(item))).join('\n') + '\n\n';
    }
    if (tag === 'TABLE') {
      const rows = [...node.rows].map(row => [...row.cells].map(cell => oneLine(children(cell))));
      if (!rows.length || !rows[0].length) return '';
      rows.splice(1,0,rows[0].map(() => '---'));
      return '\n\n' + rows.map(row => '| ' + row.join(' | ') + ' |').join('\n') + '\n\n';
    }
    const content = children(node);
    switch (tag) {
      case 'H2': case 'H3': return '\n\n' + (tag === 'H2' ? '## ' : '### ') + oneLine(content) + '\n\n';
      case 'P': case 'DIV': case 'SECTION': return '\n\n' + content.trim() + '\n\n';
      case 'B': case 'STRONG': return '**' + oneLine(content) + '**';
      case 'I': case 'EM': return '*' + oneLine(content) + '*';
      case 'BLOCKQUOTE': return '\n\n> ' + oneLine(content) + '\n\n';
      case 'BR': return ' ';
      case 'A': {
        const url = node.getAttribute('href') || '';
        return safeBlogLink(url) ? '[' + oneLine(content) + '](' + url + ')' : content;
      }
      default: return content;
    }
  }
  return children(template.content).trim().replace(/\n{3,}/g,'\n\n');
}
