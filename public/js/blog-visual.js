import {clipboardMarkdown, escapeBlogText, safeBlogLink} from './blog-paste.js?v=4.13.11';
import {renderMarkdown} from './blog-markdown.js?v=4.13.11';

export function visualEditor(root, getImages, onChange) {
  const doc = root.ownerDocument;
  const selection = doc.getSelection();
  let range;

  const imageMap = () => new Map(getImages().map(image => [image.url,image]));
  const render = markdown => renderMarkdown(markdown,imageMap());

  function remember() {
    if (selection.rangeCount && root.contains(selection.getRangeAt(0).commonAncestorContainer)) {
      range = selection.getRangeAt(0).cloneRange();
    }
  }

  function restore() {
    root.focus();
    if (!range || !root.contains(range.commonAncestorContainer)) {
      range = doc.createRange();
      range.selectNodeContents(root);
      range.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function normalize() {
    remember();
    for (const node of root.querySelectorAll('b,i')) {
      const replacement = doc.createElement(node.tagName === 'B' ? 'strong' : 'em');
      const start = range && [range.startContainer,range.startOffset];
      const end = range && [range.endContainer,range.endOffset];
      replacement.append(...node.childNodes);
      node.replaceWith(replacement);
      if (start && root.contains(start[0] === node ? replacement : start[0]) && root.contains(end[0] === node ? replacement : end[0])) {
        range.setStart(start[0] === node ? replacement : start[0],start[1]);
        range.setEnd(end[0] === node ? replacement : end[0],end[1]);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }

  function changed() {
    if (root.textContent) normalize();
    onChange(clipboardMarkdown(root.innerHTML,getImages(),doc));
  }

  function execute(command, value = null) {
    if (!root.isContentEditable) return;
    restore();
    const bold = command === 'bold';
    if (bold) root.classList.add('blog-visual-formatting');
    try {
      doc.execCommand('styleWithCSS',false,false);
      doc.execCommand(command,false,value);
    } finally {
      if (bold) root.classList.remove('blog-visual-formatting');
    }
    changed();
  }

  function block(tag, always = false) {
    restore();
    const node = selection.anchorNode;
    const current = (node.nodeType === 1 ? node : node.parentElement)?.closest(tag);
    execute('formatBlock',!always && current && root.contains(current) ? 'p' : tag);
  }

  function link() {
    restore();
    const node = selection.anchorNode;
    const existing = (node.nodeType === 1 ? node : node.parentElement)?.closest('a');
    const url = window.prompt('Endereço do link',existing?.getAttribute('href') || 'https://')?.trim();
    if (!url) return;
    if (!safeBlogLink(url)) throw new Error('Informe um link HTTP, HTTPS ou um caminho local.');
    if (existing && root.contains(existing)) {
      range.selectNodeContents(existing);
      execute('createLink',url);
    } else if (range.collapsed) {
      const text = doc.createElement('a');
      text.href = url;
      text.textContent = url;
      execute('insertHTML',text.outerHTML);
    } else execute('createLink',url);
  }

  function transfer(event, data) {
    event.preventDefault();
    if (!data || !root.isContentEditable) return;
    const html = data.getData('text/html');
    const markdown = html ? clipboardMarkdown(html,getImages(),doc) : data.getData('text/plain')
      .split(/\r?\n/).map(escapeBlogText).join('\n\n');
    if (markdown) execute('insertHTML',render(markdown));
  }

  doc.addEventListener('selectionchange',remember);
  root.addEventListener('input',event => {
    if (!event.isComposing) changed();
  });
  root.addEventListener('compositionend',changed);
  root.addEventListener('paste',event => { remember();transfer(event,event.clipboardData); });
  root.addEventListener('dragover',event => event.preventDefault());
  root.addEventListener('drop',event => {
    const droppedAt = doc.caretRangeFromPoint?.(event.clientX,event.clientY);
    if (droppedAt && root.contains(droppedAt.commonAncestorContainer)) range = droppedAt;
    transfer(event,event.dataTransfer);
  });
  root.addEventListener('beforeinput',event => {
    if (event.inputType.startsWith('insertFromPaste') || event.inputType === 'insertFromDrop') event.preventDefault();
  });
  root.addEventListener('keydown',event => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && ['b','i'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      remember();
      execute(event.key.toLowerCase() === 'b' ? 'bold' : 'italic');
    } else if (event.key === 'Enter' && !event.shiftKey && selection.isCollapsed) {
      const node = selection.anchorNode;
      const parent = (node?.nodeType === 1 ? node : node?.parentElement)?.closest('h2,h3,blockquote');
      if (!parent || !root.contains(parent)) return;
      const remainder = doc.createRange();
      remainder.selectNodeContents(parent);
      remainder.setStart(node,selection.anchorOffset);
      if (!remainder.toString().trim()) {
        event.preventDefault();
        doc.execCommand('insertParagraph');
        remember();
        block('p',true);
      }
    }
  });

  return {
    remember,
    execute,
    block,
    link,
    load(markdown) {
      root.innerHTML = render(markdown);
      range = undefined;
    },
    table() {
      execute('insertHTML','<table><thead><tr><th>Coluna 1</th><th>Coluna 2</th></tr></thead><tbody><tr><td>Valor 1</td><td>Valor 2</td></tr></tbody></table><p><br></p>');
    },
    insertImage(image) {
      const alt = image.alt.replace(/[\[\]\r\n]/g,' ').trim() || 'Imagem';
      execute('insertHTML',render('![' + alt + '](' + image.url + ')') + '<p><br></p>');
    },
  };
}
