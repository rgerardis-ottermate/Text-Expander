import { clipboard } from 'electron';
import { uIOhook, UiohookKey } from 'uiohook-napi';

const BACKSPACE_DELAY_MS = 10;
const PASTE_DELAY_MS = 50;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function replaceText(newText: string, backspaceCount: number): Promise<void> {
  // Step 1: Simulate backspaces to delete the trigger + delimiter
  for (let i = 0; i < backspaceCount; i++) {
    uIOhook.keyTap(UiohookKey.Backspace);
    await sleep(BACKSPACE_DELAY_MS);
  }

  if (!newText) return;

  // Step 2: Write the expansion to the clipboard
  const previousClipboard = clipboard.readText();
  clipboard.writeText(newText);

  // Step 3: Wait a moment then simulate Ctrl+V to paste
  await sleep(PASTE_DELAY_MS);
  uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl]);

  // Step 4: Restore the original clipboard after a delay
  await sleep(200);
  clipboard.writeText(previousClipboard);
}
