import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export type TerminalMessage = {
  header: string;
  details?: string;
  type: 'info' | 'warn' | 'error' | 'debug';
};
/**
 * Service for logging messages to a terminal-like display.
 * Manages message history and provides an observable stream for new messages.
 */
@Injectable({
  providedIn: 'root',
})
export class TerminalService {
  private messages: TerminalMessage[] = [];
  private messageSubject = new BehaviorSubject<TerminalMessage[]>(
    this.messages
  );
  private ansiColorMap: { [key: string]: string } = {
    '30': 'black', //black
    '31': 'red', //red
    '32': 'green', //green
    '33': 'yellow', //yellow
    '34': 'blue', //blue
    '35': 'magenta', //magenta
    '36': 'cyan', //cyan
    '37': 'white', //white
    '90': 'gray', //gray
  };

  /**
   * Observable stream of all current messages.
   * Components can subscribe to this to get updates to the terminal output.
   */
  public messages$: Observable<TerminalMessage[]> =
    this.messageSubject.asObservable();

  constructor() {
    this.log('Angular: Terminal initialized.');
  }

  private _logger(message: string, type = 'info', details?: string): void {
    //#region
    const timestamp = new Date().toLocaleTimeString();
    const formattedMessage = `[${timestamp}] ${this._ansiToHtml(message)}`;
    const t = type as TerminalMessage['type'];
    this.messages.push({ header: formattedMessage, type: t, details });
    // Limit history size to prevent excessive memory usage (e.g., last 500 messages)
    if (this.messages.length > 500) {
      this.messages.shift(); // Remove the oldest message
    }
    this.messageSubject.next([...this.messages]); // Emit a new array to trigger change detection
    //#endregion
  }

  log(message: string, details?: string): void {
    //#region
    this._logger(message, 'info', details);
    //#endregion
  }

  error(message: string, details?: string): void {
    //#region
    this._logger(message, 'error', details);
    //#endregion
  }

  warning(message: string, details?: string): void {
    //#region
    this._logger(message, 'warning', details);
    //#endregion
  }

  debug(message: string, details?: string): void {
    //#region
    this._logger(message, 'debug', details);
    //#endregion
  }

  /**
   * Clears all messages from the terminal history.
   */
  clear(): void {
    //#region
    this.messages = []; // Reset the messages array to empty
    this.messageSubject.next([]); // Emit an empty array to notify subscribers of the change
    //#endregion
  }

  /* eslint-disable */
  private _ansiToHtml(input: string) {
    //#region
    // Escape HTML special characters first
    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    // const escapeHtml = (str: string) => str;

    let html = '';
    let openSpan = false;
    // Match ANSI sequences and text between them
    const pattern = /(\x1b\[\d+m)|([^\x1b]+)/g;
    let match;
    while ((match = pattern.exec(input)) !== null) {
      if (match[1]) {
        const code = (match[1].match(/\x1b\[(\d+)m/) as any)[1];

        if (code === '0') {
          if (openSpan) {
            html += '</span>';
            openSpan = false;
          }
        } else if (this.ansiColorMap[code]) {
          if (openSpan) {
            html += '</span>';
          }
          html += `<span class="${this.ansiColorMap[code]}">`;
          openSpan = true;
        }
      } else if (match[2]) {
        html += escapeHtml(match[2]);
      }
    }

    if (openSpan) {
      html += '</span>';
    }

    return html;
    //#endregion
  }
  /* eslint-enable */
}
