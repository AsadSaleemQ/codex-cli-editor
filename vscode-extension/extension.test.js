'use strict';

const assert = require('assert');
const path = require('path');
const manifest = require('./package.json');
const { activate, readCodexState, route, smartPaste } = require('./extension');

function fakeIo(records) {
  return {
    readdirSync: () => Object.keys(records),
    readFileSync: (file) => records[path.basename(file)].json,
    statSync: (file) => ({ mtimeMs: records[path.basename(file)].mtime })
  };
}

(async () => {
  assert.match(manifest.description, /enhanced Codex/);
  assert.ok(manifest.displayName.startsWith('Codex'));
  assert.deepStrictEqual(manifest.keywords.includes('codex'), true);

  const records = {
    '20.json': { mtime: 2, json: JSON.stringify({ schema_version: 1, pid: 20, console_pids: [10, 20], prompt_active: true }) },
    '30.json': { mtime: 1, json: JSON.stringify({ schema_version: 1, pid: 30, console_pids: [99], prompt_active: true }) }
  };
  assert.deepStrictEqual(
    readCodexState('ignored', 10, fakeIo(records), () => true),
    { matched: true, active: true, fullscreenTranscript: undefined, mtime: 2 }
  );
  records['20.json'].json = JSON.stringify({ schema_version: 1, pid: 20, console_pids: [10, 20], prompt_active: false });
  assert.deepStrictEqual(
    readCodexState('ignored', 10, fakeIo(records), () => true),
    { matched: true, active: false, fullscreenTranscript: undefined, mtime: 2 }
  );
  assert.deepStrictEqual(
    readCodexState('ignored', 88, fakeIo(records), () => true),
    { matched: false, active: false }
  );

  const calls = [];
  const vscode = {
    window: { activeTerminal: { processId: Promise.resolve(10), sendText: (text, newline) => calls.push(['send', text, newline]) } },
    commands: { executeCommand: async (...args) => calls.push(['command', ...args]) },
    env: { clipboard: { readText: async () => 'clipboard text' } }
  };
  const handlers = new Map();
  vscode.commands.registerCommand = (id, run) => {
    handlers.set(id, run);
    return { dispose() {} };
  };
  activate({ subscriptions: [] }, vscode);
  const wheelUp = handlers.get('codexCliEditor.wheelUp');
  const wheelDown = handlers.get('codexCliEditor.wheelDown');
  const jumpToLatest = handlers.get('codexCliEditor.jumpToLatest');
  const changeScrollMode = handlers.get('codexCliEditor.changeScrollMode');

  const original = require('fs');
  const oldRead = original.readFileSync;
  const oldList = original.readdirSync;
  const oldStat = original.statSync;
  const oldKill = process.kill;
  const oldLocal = process.env.LOCALAPPDATA;
  try {
    original.readdirSync = fakeIo(records).readdirSync;
    original.readFileSync = fakeIo(records).readFileSync;
    original.statSync = fakeIo(records).statSync;
    process.kill = () => true;
    process.env.LOCALAPPDATA = 'ignored';

    records['20.json'].json = JSON.stringify({ schema_version: 1, pid: 20, console_pids: [10], prompt_active: true });
    await route(vscode, '\u001b[1;5H', 'workbench.action.terminal.scrollToTop');
    assert.deepStrictEqual(calls.pop(), ['send', '\u001b[1;5H', false]);

    records['20.json'].json = JSON.stringify({ schema_version: 1, pid: 20, console_pids: [10], prompt_active: false });
    await route(vscode, '\u001b[1;5H', 'workbench.action.terminal.scrollToTop');
    assert.deepStrictEqual(calls.pop(), ['command', 'workbench.action.terminal.scrollToTop']);

    await smartPaste(vscode);
    assert.deepStrictEqual(calls.pop(), ['command', 'workbench.action.terminal.paste']);

    vscode.env.clipboard.readText = async () => '';
    await smartPaste(vscode);
    assert.deepStrictEqual(calls.pop(), [
      'command',
      'workbench.action.terminal.sendSequence',
      { text: '\u0016' }
    ]);

    vscode.window.activeTerminal.processId = Promise.resolve(88);
    await smartPaste(vscode);
    assert.deepStrictEqual(calls.pop(), ['command', 'workbench.action.terminal.paste']);

    const terminal = vscode.window.activeTerminal;
    const setBridge = (record) => {
      records['20.json'].json = JSON.stringify({
        schema_version: 1,
        pid: 20,
        console_pids: [10],
        prompt_active: true,
        ...record
      });
    };
    let picks = 0;
    let nextChoice;
    vscode.window.showQuickPick = async (items) => {
      picks += 1;
      return items.find(({ fullscreen }) => fullscreen === nextChoice);
    };

    await wheelUp();
    await wheelDown();
    await jumpToLatest();
    await changeScrollMode();
    assert.deepStrictEqual(calls.splice(0), [
      ['command', 'workbench.action.terminal.scrollUpPage'],
      ['command', 'workbench.action.terminal.scrollDownPage'],
      ['command', 'workbench.action.terminal.scrollToBottom']
    ]);
    assert.strictEqual(picks, 0);

    terminal.processId = Promise.resolve(10);
    setBridge({ fullscreen_transcript: false });
    await wheelUp();
    assert.deepStrictEqual(calls.splice(0), [['command', 'workbench.action.terminal.scrollUpPage']]);
    assert.strictEqual(picks, 0);

    setBridge({ fullscreen_transcript: true });
    await wheelUp();
    await wheelDown();
    await jumpToLatest();
    assert.deepStrictEqual(calls.splice(0), [
      ['send', '\u001b[5~', false],
      ['send', '\u001b[6~', false]
    ]);
    assert.strictEqual(picks, 0);

    setBridge({ fullscreen_transcript: true, prompt_active: false });
    await wheelUp();
    setBridge({});
    await wheelUp();
    assert.deepStrictEqual(calls.splice(0), []);
    assert.strictEqual(picks, 1);

    nextChoice = true;
    await wheelUp();
    await wheelDown();
    await jumpToLatest();
    assert.deepStrictEqual(calls.splice(0), [
      ['send', '\u001b[5~', false],
      ['send', '\u001b[6~', false]
    ]);
    assert.strictEqual(picks, 2);

    nextChoice = false;
    await changeScrollMode();
    await wheelDown();
    assert.deepStrictEqual(calls.splice(0), [['command', 'workbench.action.terminal.scrollDownPage']]);
    assert.strictEqual(picks, 3);

    const anotherTerminal = { ...terminal };
    vscode.window.activeTerminal = anotherTerminal;
    let showPick;
    const pickOpened = new Promise((resolve) => { showPick = resolve; });
    vscode.window.showQuickPick = (items) => new Promise((resolve) => {
      showPick(() => resolve(items[0]));
    });
    const pendingScroll = wheelUp();
    const finishPick = await pickOpened;
    vscode.window.activeTerminal = terminal;
    finishPick();
    await pendingScroll;
    assert.deepStrictEqual(calls.splice(0), []);

    vscode.window.activeTerminal = undefined;
    await route(vscode, '\u001b[1;5H', 'workbench.action.terminal.scrollToTop');
    await smartPaste(vscode);
    await wheelDown();
    await jumpToLatest();
    assert.strictEqual(calls.length, 0);
  } finally {
    original.readFileSync = oldRead;
    original.readdirSync = oldList;
    original.statSync = oldStat;
    process.kill = oldKill;
    if (oldLocal === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = oldLocal;
  }

  const activationCommands = manifest.activationEvents.map((event) =>
    event.replace(/^onCommand:/, ''));
  const contributedCommands = manifest.contributes.commands.map(({ command }) => command);
  const keybindingCommands = manifest.contributes.keybindings.map(({ command }) => command);
  assert.deepStrictEqual([...handlers.keys()].sort(), activationCommands.sort());
  assert.deepStrictEqual([...handlers.keys()].sort(), contributedCommands.sort());
  assert.deepStrictEqual(keybindingCommands, [
    'codexCliEditor.promptHome', 'codexCliEditor.promptEnd', 'codexCliEditor.smartPaste'
  ]);
  const { menus } = manifest.contributes;
  const wheelCommands = ['codexCliEditor.wheelUp', 'codexCliEditor.wheelDown'];
  const scrollCommands = [...wheelCommands, 'codexCliEditor.jumpToLatest', 'codexCliEditor.changeScrollMode'];
  assert.deepStrictEqual(menus['view/title'].map(({ command }) => command), wheelCommands);
  assert.ok(menus['view/title'].every(({ when }) => when === 'view == terminal'));
  assert.deepStrictEqual(menus['editor/title'].map(({ command }) => command), wheelCommands);
  assert.ok(menus['editor/title'].every(({ when }) => when === 'resourceScheme == vscode-terminal'));
  assert.deepStrictEqual(menus['terminal/context'].map(({ command }) => command), scrollCommands);
  assert.deepStrictEqual(menus.commandPalette.map(({ command }) => command), scrollCommands);
  console.log('VS Code bridge tests passed');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
