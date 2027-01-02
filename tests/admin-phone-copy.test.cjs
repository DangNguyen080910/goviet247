const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function harness(mobile, fail = false) {
  const events = [];
  const write = async value => {
    if (fail) throw Error('denied');
    events.push(value);
  };
  let menu, targetPhone;
  const alert = (_, message, options) => {
    if (options) menu = options;
    else events.push('error');
  };
  const jsx = (type, props) => typeof type === 'function' ? type(props) : props;
  const modules = {
    react: { useEffect() {}, useState: initial => !mobile && initial === null
      ? [targetPhone, next => { targetPhone = next; }]
      : [initial, value => events.push(value ? 'success' : 'reset')] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Alert: { alert }, Linking: { openURL: async url => events.push(url) } },
    'expo-clipboard': { setStringAsync: write },
    '@mui/material': {},
    '../../utils/clipboard': { copyText: write },
  };
  for (const name of ['adminPhoneLinks', 'CopyValue', 'PhoneActions', 'CopyAddress']) {
    const fileName = name === 'adminPhoneLinks' ? 'apps/api/src/shared/adminPhoneLinks.js' : mobile ? 'apps/admin-mobile/components/'+name+'.tsx' : 'apps/web/src/components/admin/'+name+'.jsx';
    const { outputText } = ts.transpileModule(fs.readFileSync(fileName, 'utf8'), {
      fileName, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
    });
    const target = {};
    new Function('exports','require','window',outputText)(target, key => modules[key], { alert });
    modules['./'+name] = target;
    if (name === 'adminPhoneLinks') {
      modules['../../api/src/shared/adminPhoneLinks.js'] = target;
      modules['../../../../api/src/shared/adminPhoneLinks.js'] = target;
    }
  }
  return {
    events, menu: () => menu, actions: phone => modules['./PhoneActions'].default({phone}),
    phone: phone => modules['./PhoneActions'].default({phone})?.children[0] ?? null,
    address: modules['./CopyAddress'].default || modules['./CopyAddress'].CopyAddress,
    press: button => (button.onClick || button.onPress)({
      stopPropagation: () => events.push('stop'), preventDefault: () => events.push('prevent'),
    }),
  };
}

for (const mobile of [false,true]) {
  const platform = mobile ? 'mobile' : 'web';
  test(platform+' copies the displayed prefix and stops parent actions', async () => {
    const h = harness(mobile);
    for (const phone of [null, '', '--', 'N/A', '09***342', '090xxx', 'Chưa cập nhật']) assert.equal(h.phone(phone), null);
    for (const [input, expected] of [['090 123-4567','0901234567'], ['+84 (90) 123.4567','+84901234567']]) {
      await h.press(h.phone(input));
      assert.deepEqual(h.events.splice(0), [...(mobile ? [] : ['prevent']), 'stop', expected, 'success']);
    }
    await h.press(h.address({address:'12 Đường A, Phường 1'}));
    assert.equal(h.events.at(-2),'12 Đường A, Phường 1');
  });
  test(platform+' reports a denied clipboard write', async () => {
    const h = harness(mobile, true);
    await h.press(h.phone('0901234567'));
    assert.ok(h.events.includes('error'));
    assert.ok(!h.events.includes('success'));
  });
}

test('mobile waits for an explicit choice before opening Zalo or the dialer', async () => {
  for (const [index, url] of [[0,'https://zalo.me/84901234567'],[1,'tel:0901234567'],[2,null]]) {
    const h = harness(true);
    await h.press(h.actions('090 123 4567').children[1]);
    assert.deepEqual(h.events,['stop']);
    assert.deepEqual(h.menu().map(option=>option.text),['Gọi Zalo','Gọi thường','Hủy']);
    h.menu()[index].onPress?.();
    assert.deepEqual(h.events,url ? ['stop', url] : ['stop']);
  }
});

test('web dialog links use the selected number and close on cancel', async () => {
  const h = harness(false);
  const render = () => h.actions('+84 90 123 4567').children;
  assert.ok(!render()[2]);
  await h.press(render()[1]);
  assert.deepEqual(h.events,['stop']);
  const dialog = render()[2];
  const buttons = dialog.children[1].children.children;
  assert.equal(buttons[0].href,'https://zalo.me/84901234567');
  assert.equal(buttons[1].href,'tel:+84901234567');
  dialog.children[2].children.onClick();
  assert.ok(!render()[2]);
});
