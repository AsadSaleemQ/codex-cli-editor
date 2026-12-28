'use strict';

const fs = require('fs');
const path = require('path');

function processIsAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (_) {
    return false;
  }
}

function readCodexState(directory, terminalPid, io = fs, isAlive = processIsAlive) {
  if (!Number.isInteger(terminalPid) || terminalPid <= 0) return { matched: false, active: false };
  let names;
  try {
    names = io.readdirSync(directory).filter((name) => /^\d+\.json$/.test(name));
  } catch (_) {
    return { matched: false, active: false };
  }
  const matches = [];
  for (const name of names) {
    const file = path.join(directory, name);
    try {
      const record = JSON.parse(io.readFileSync(file, 'utf8'));
      if (record.schema_version !== 1 || !isAlive(record.pid)) continue;
      if (!Array.isArray(record.console_pids) || !record.console_pids.includes(terminalPid)) continue;
      matches.push({
        matched: true,
        active: record.prompt_active === true,
        fullscreenTranscript: record.fullscreen_transcript === undefined
          ? undefined
          : record.fullscreen_transcript === true,
        mtime: io.statSync(file).mtimeMs
      });
    } catch (_) {
      // A writer may be replacing the record. Falling back is always safe.
    }
  }
  matches.sort((left, right) => right.mtime - left.mtime);
  return matches[0] || { matched: false, active: false };
}

async function activeCodexState(vscode) {
  const terminal = vscode.window.activeTerminal;
  if (!terminal) return { terminal: undefined, matched: false, active: false };
  const terminalPid = await terminal.processId;
  const localAppData = process.env.LOCALAPPDATA;
  const directory = localAppData && path.join(localAppData, 'CodexCLIEditor', 'vscode-bridge');
  const state = directory
    ? readCodexState(directory, terminalPid)
    : { matched: false, active: false };
  return { terminal, ...state };
}

async function route(vscode, sequence, fallbackCommand) {
  const state = await activeCodexState(vscode);
  if (!state.terminal) return;
  if (state.active) {
    state.terminal.sendText(sequence, false);
    return;
  }
  await vscode.commands.executeCommand(fallbackCommand);
}

async function smartPaste(vscode) {
  const state = await activeCodexState(vscode);
  if (!state.terminal) return;
  if (!state.matched) {
    await vscode.commands.executeCommand('workbench.action.terminal.paste');
    return;
  }
  const text = await vscode.env.clipboard.readText();
  if (text.length > 0) {
    await vscode.commands.executeCommand('workbench.action.terminal.paste');
    return;
  }

  await vscode.commands.executeCommand(
    'workbench.action.terminal.sendSequence',
    { text: '\u0016' }
  );
}

async function chooseScrollMode(vscode, terminal, legacyModes) {
  let mode = legacyModes.get(terminal);
  if (!mode) {
    mode = {};
    legacyModes.set(terminal, mode);
  }
  if (!mode.pending) {
    mode.pending = Promise.resolve(vscode.window.showQuickPick([
      { label: 'Full-screen Codex chat (Page Up / Page Down)', fullscreen: true },
      { label: 'VS Code terminal scrollback', fullscreen: false }
    ], { title: 'Choose how to scroll this Codex terminal' })).then((choice) => {
      if (choice && vscode.window.activeTerminal === terminal) mode.fullscreen = choice.fullscreen;
    }).finally(() => {
      mode.pending = undefined;
    });
  }
  await mode.pending;
}

async function scrollTranscript(vscode, legacyModes, terminalCommand, pageSequence) {
  let state = await activeCodexState(vscode);
  const terminal = state.terminal;
  if (!terminal || terminal !== vscode.window.activeTerminal) return;

  let legacyFullscreen = legacyModes.get(terminal)?.fullscreen;
  if (pageSequence && state.active && state.fullscreenTranscript === undefined && legacyFullscreen === undefined) {
    await chooseScrollMode(vscode, terminal, legacyModes);
    legacyFullscreen = legacyModes.get(terminal)?.fullscreen;
    if (legacyFullscreen === undefined || terminal !== vscode.window.activeTerminal) return;
    state = await activeCodexState(vscode);
    if (terminal !== state.terminal || terminal !== vscode.window.activeTerminal) return;
  }

  const fullscreen = state.fullscreenTranscript ?? (state.matched && legacyFullscreen);
  if (fullscreen) {
    if (state.active && pageSequence) terminal.sendText(pageSequence, false);
    return;
  }
  await vscode.commands.executeCommand(terminalCommand);
}

function activate(context, vscode = require('vscode')) {
  const legacyModes = new WeakMap();
  context.subscriptions.push(
    vscode.commands.registerCommand('codexCliEditor.promptHome', () =>
      route(vscode, '\u001b[1;5H', 'workbench.action.terminal.scrollToTop')),
    vscode.commands.registerCommand('codexCliEditor.promptEnd', () =>
      route(vscode, '\u001b[1;5F', 'workbench.action.terminal.scrollToBottom')),
    vscode.commands.registerCommand('codexCliEditor.smartPaste', () =>
      smartPaste(vscode)),
    vscode.commands.registerCommand('codexCliEditor.wheelUp', () =>
      scrollTranscript(vscode, legacyModes, 'workbench.action.terminal.scrollUpPage', '\u001b[5~')),
    vscode.commands.registerCommand('codexCliEditor.wheelDown', () =>
      scrollTranscript(vscode, legacyModes, 'workbench.action.terminal.scrollDownPage', '\u001b[6~')),
    vscode.commands.registerCommand('codexCliEditor.jumpToLatest', () =>
      scrollTranscript(vscode, legacyModes, 'workbench.action.terminal.scrollToBottom')),
    vscode.commands.registerCommand('codexCliEditor.changeScrollMode', async () => {
      const state = await activeCodexState(vscode);
      if (state.active && state.fullscreenTranscript === undefined && state.terminal === vscode.window.activeTerminal) {
        await chooseScrollMode(vscode, state.terminal, legacyModes);
      }
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate, readCodexState, route, smartPaste };
