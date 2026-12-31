const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

(async () => {
  const { groups, values, url } = await window.desktop.settings();
  const tabs = document.getElementById('tabs');
  const content = document.getElementById('content');

  const field = (setting) => {
    const value = values[setting.name] || '';
    const update = (event) => (values[setting.name] = event.target.value.trim());
    let input;
    if (setting.options) {
      input = el('select', { onchange: update });
      input.append(...setting.options.map(([id, text]) => el('option', { value: id, textContent: text, selected: id === value })));
    } else {
      input = el('input', { type: setting.secret ? 'password' : 'text', value, placeholder: setting.placeholder || '', oninput: update, spellcheck: false, autocomplete: 'off' });
      if (setting.secret) {
        input.onfocus = () => (input.type = 'text');
        input.onblur = () => (input.type = 'password');
      }
    }
    return el('label', {}, el('span', { textContent: setting.label }), input);
  };

  const callback = (section, id) => {
    const direct = `${url}/integrations/social/${id}`;
    const address = section.redirect && !url.startsWith('https') ? `https://redirectmeto.com/${direct}` : direct;
    const button = el('button', {
      textContent: 'Chép',
      onclick: async () => {
        await navigator.clipboard.writeText(address);
        button.textContent = 'Đã chép';
        setTimeout(() => (button.textContent = 'Chép'), 1500);
      },
    });
    return el('div', { className: 'callback' }, el('span', { textContent: 'Callback:' }), el('code', { textContent: address }), button);
  };

  const show = (group) => {
    for (const tab of tabs.children) {
      tab.setAttribute('aria-current', tab.textContent === group.title);
    }
    content.replaceChildren(
      el('h1', { textContent: group.title }),
      el('p', { className: 'note', textContent: group.note || '' }),
      ...group.sections.map((section) =>
        el(
          'section',
          {},
          el(
            'div',
            { className: 'head' },
            el('h2', { textContent: section.title }),
            ...(section.link ? [el('button', { className: 'link', textContent: 'Lấy khoá', onclick: () => window.desktop.open(section.link) })] : [])
          ),
          ...(section.hint ? [el('p', { className: 'hint', textContent: section.hint })] : []),
          ...section.keys.map(field),
          ...(section.callback || []).map((id) => callback(section, id))
        )
      )
    );
    scrollTo(0, 0);
  };

  tabs.append(...groups.map((group) => el('button', { textContent: group.title, onclick: () => show(group) })));
  show(groups[0]);

  const save = document.getElementById('save');
  save.onclick = async () => {
    save.disabled = true;
    const problem = await window.desktop.save(values);
    document.getElementById('error').textContent = problem || '';
    save.disabled = false;
  };
})();
