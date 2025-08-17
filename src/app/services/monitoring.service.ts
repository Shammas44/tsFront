import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subscription } from 'rxjs';
import { WasmLoaderService, MyWasmModule } from './wasmLoader.service';
import { TerminalService } from './terminal.service';
import {
  SFIX_MAX_TAG_LEN,
  SFIX_MAX_VALUE_LEN,
  SFIX_PAIR_SIZE,
  SFIX_KEY_VALUE_SIZE,
  SFIX_MSG_SIZE,
  writeStringToCCharArray,
  readStringFromCCharArray,
  SFIX_TAGSNUM,
  SFIX_Tag,
} from '../utils/sfix.util';

// Define a type for a parsed SFIX message for internal use
export interface ParsedSfixMessage {
  raw: string;
  length: number;
  type: string;
  pairs: { tag: string; value: string }[];
  errorCode?: number; // For parse errors
}

export interface SFIXBase {
  'Body length': number;
  'Message type': 'C' | 'O' | 'E' | 'T';
  'Protocol version': string;
}

export interface SFIXCandle extends SFIXBase {
  Close: number;
  Date: string;
  'Down ticks': number;
  'Down volume': number;
  High: 42447;
  Low: 42441;
  Open: 42443;
  Time: string;
  Timestamp: number;
  'Total ticks': number;
  'Total volume': number;
  'Up ticks': number;
  'Up volume': number;
}

export interface SFIXCOrder extends SFIXBase {
  'Client order id': string;
  Timestamp: number;
  Date: string;
  Time: string;
  Quantity: number;
  Price: number;
  'Order type': 'MARKET' | 'LIMIT' | 'STOP LIMIT';
  'Order status': 'EXECUTED';
  Side: 'BUY' | 'SELL' | 'NONE';
  Symbol: string;
}

@Injectable({
  providedIn: 'root',
})
export class MonitoringService implements OnDestroy {
  url: string = 'ws://localhost:8081';
  private wasmModule: MyWasmModule | null = null;
  private wasmSubscription: Subscription;
  private webSocket: WebSocket | null = null;
  private _isConnected = new BehaviorSubject<boolean>(false);
  public readonly isConnected$: Observable<boolean> =
    this._isConnected.asObservable();
  private _parsedMessages = new BehaviorSubject<SFIXBase | null>(null);
  public readonly parsedMessages$: Observable<SFIXBase | null> =
    this._parsedMessages.asObservable();
  // Reconnection properties
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10; // Max attempts before giving up
  private reconnectIntervalMs = 1000; // Base delay in ms (1 second)
  private reconnectTimeoutId: any; // To store the setTimeout ID
  private isManualDisconnect = false; // Flag to indicate if disconnect was intentional

  constructor(
    private wasmLoader: WasmLoaderService,
    private terminalService: TerminalService
  ) {
    //#region
    this.terminalService.log(
      'Angular: MonitoringService initialized. Waiting for WASM module.'
    );
    // Load WASM module when service starts
    this.wasmSubscription = this.wasmLoader.getWasmModule().subscribe(
      (module) => {
        this.wasmModule = module;
        this.terminalService.log(
          'Angular: WASM module loaded. SFIX features available.'
        );
        this.connectWebSocket();
      },
      (error) => {
        this.terminalService.error(
          `Angular: WASM module loading error: ${error.message}`,
          'error'
        );
      }
    );
    //#endregion
  }

  ngOnDestroy(): void {
    //#region
    this.wasmSubscription.unsubscribe();
    this.disconnectWebSocket(); // Ensure WebSocket is closed
    this._parsedMessages.complete();
    this._isConnected.complete(); // Complete BehaviorSubject on destroy
    clearTimeout(this.reconnectTimeoutId); // Clear any pending reconnect timers
    //#endregion
  }

  /**
   * Connects to the WebSocket endpoint.
   * @param url The WebSocket URL (e.g., 'ws://localhost:8081/sfix').
   */
  connectWebSocket(): void {
    // #region
    // Clear any existing reconnect timeout before attempting a new connection
    clearTimeout(this.reconnectTimeoutId);

    if (this.webSocket && this.webSocket.readyState === WebSocket.OPEN) {
      this.terminalService.log('Angular: WebSocket is already connected.');
      return;
    }
    if (!this.wasmModule) {
      this.terminalService.error(
        'Angular: WASM module not loaded. Cannot connect WebSocket.',
        'error'
      );
      return;
    }

    this.terminalService.log(
      `Angular: Attempting to connect to WebSocket: ${this.url}`
    );
    this.webSocket = new WebSocket(this.url);

    this.webSocket.onopen = () => {
      this.terminalService.log('Angular: WebSocket connected successfully.');
      this._isConnected.next(true);
      // Reset reconnection attempts and interval on successful connection
      this.reconnectAttempts = 0;
      this.reconnectIntervalMs = 1000;
      this.isManualDisconnect = false; // Reset manual disconnect flag
    };

    this.webSocket.onmessage = (event) => {
      const rawMessage = event.data;
      try {
        const parsed: SFIXBase[] = JSON.parse(rawMessage);
        if (Array.isArray(parsed) && parsed.length == 1) {
          const jsonPretty = JSON.stringify(parsed[0], null, 2);
          this._parsedMessages.next(parsed[0]);
          this.terminalService.log(
            `Monitoring: Received '${parsed[0]['Message type']}' notification.`,
            jsonPretty
          );
        }
      } catch (error) {
        this.terminalService.error(
          `Monitoring: Error parsing WebSocket message: ${error}`
        );
      }
    };

    this.webSocket.onclose = (event) => {
      this._isConnected.next(false);
      this.terminalService.error(
        `Angular: WebSocket disconnected. Code: ${event.code}, Reason: ${event.reason}`
      );

      // Only attempt to reconnect if it wasn't a manual disconnect
      if (!this.isManualDisconnect) {
        this.scheduleReconnect();
      } else {
        // If it was a manual disconnect, ensure the flag is reset for future connections
        this.isManualDisconnect = false;
      }
    };

    this.webSocket.onerror = (error) => {
      this.terminalService.error(`Angular: WebSocket error: ${error}`);
      this._isConnected.next(false);
      // onerror usually precedes onclose, so reconnection will be handled by onclose
    };
    // #endregion
  }

  /**
   * Schedules a reconnection attempt with exponential backoff.
   */
  private scheduleReconnect(): void {
    this.reconnectAttempts++;

    if (this.reconnectAttempts > this.maxReconnectAttempts) {
      this.terminalService.error(
        `Angular: Max reconnection attempts (${this.maxReconnectAttempts}) reached. Giving up.`
      );
      return;
    }

    // Calculate exponential backoff
    // currentDelay = baseInterval * (2^(attempts - 1))
    let currentDelay =
      this.reconnectIntervalMs * Math.pow(2, this.reconnectAttempts - 1);
    // Cap the delay to prevent excessively long waits (e.g., 30 seconds max)
    const maxDelay = 30 * 1000;
    currentDelay = Math.min(currentDelay, maxDelay);

    this.terminalService.log(
      `Angular: Attempting to reconnect in ${
        currentDelay / 1000
      } seconds (Attempt ${this.reconnectAttempts}/${
        this.maxReconnectAttempts
      })...`
    );

    this.reconnectTimeoutId = setTimeout(() => {
      this.connectWebSocket();
    }, currentDelay);
  }

  /**
   * Disconnects the WebSocket.
   */
  disconnectWebSocket(): void {
    // #region
    if (this.webSocket && this.webSocket.readyState === WebSocket.OPEN) {
      this.isManualDisconnect = true; // Set flag before closing
      this.webSocket.close();
      this.terminalService.log('Angular: WebSocket close requested.');
    } else {
      this.terminalService.log('Angular: WebSocket is not open.');
    }
    // #endregion
  }

  /**
   * Handles an incoming SFIX message, parses it, and logs to terminal.
   * @param rawMessage The raw SFIX message string.
   */
  private handleIncomingSfixMessage(rawMessage: string): void {
    //#region
    if (!this.wasmModule) {
      this.terminalService.error(
        'Angular: WASM module not available to parse message.'
      );
      return;
    }
    const Module = this.wasmModule;

    const messageToParse = rawMessage;
    // 1. Allocate memory for the input message
    const messagePtr = Module._malloc(messageToParse.length + 1);
    if (!messagePtr) {
      console.error('Failed to allocate memory for input message.');
      return;
    }
    Module.stringToUTF8(messageToParse, messagePtr, messageToParse.length + 1);

    // 2. Call SFIX_listLength
    const listLength = Module._SFIX_listLength(messagePtr);

    // 3. Allocate memory for SFIX_KeyValue array (for parsing)
    // Max possible pairs based on SFIX_TAGSNUM, though listLength is better for actual count
    const maxKeyValuePairs = listLength * SFIX_TAGSNUM; // Or some reasonable max
    const keyValueArrayPtr = Module._malloc(
      maxKeyValuePairs * SFIX_KEY_VALUE_SIZE
    );
    if (!keyValueArrayPtr) {
      console.error('Failed to allocate memory for SFIX_KeyValue array.');
      Module._free(messagePtr);
      return;
    }

    // 4. Call SFIX_parse
    // SFIX_parse(char *message, SFIX_KeyValue out[])
    const parseResult = Module._SFIX_parse(messagePtr, keyValueArrayPtr);

    if (parseResult === 0) {
      // Assuming 0 is success
      // Loop through and read the parsed pairs
      let obj: { [key: string]: any } = {};
      for (let i = 0; i < maxKeyValuePairs; i++) {
        const kvPtr = keyValueArrayPtr + i * SFIX_KEY_VALUE_SIZE;
        const tag = readStringFromCCharArray(
          Module,
          kvPtr + 0,
          SFIX_MAX_TAG_LEN
        ); // Tag is at offset 0
        if (tag != '') {
          const value = readStringFromCCharArray(
            Module,
            kvPtr + SFIX_MAX_TAG_LEN,
            SFIX_MAX_VALUE_LEN
          ); // Value after tag
          obj[i] = value;
        }
        if (i != 0 && i % 255 == 0) {
          // appendToOutput(JSON.stringify(obj));
          // console.log(JSON.stringify(obj))
          obj = {};
        }
      }
    }

    // 5. Call SFIX_print
    // SFIX_print(char *message, bool showLabels)
    Module._SFIX_print(messagePtr, true);

    // 6. Clean up memory
    Module._free(messagePtr);
    Module._free(keyValueArrayPtr);
    // this.pushMessage(event.data);
    // // Update the observable for other components to react to parsed messages
    // const currentParsed = this._parsedMessages.getValue();
    // this._parsedMessages.next([...currentParsed, parsedMessage]);
    //#endregion
  }

  /**
   * Composes and sends an SFIX message via WebSocket.
   * @param type The message type char.
   * @param pairs An array of { key: SFIX_Tag, value: string } objects.
   */
  sendSfixMessage(
    type: string,
    pairs: { key: SFIX_Tag; value: string }[]
  ): void {
    //#region
    if (!this.wasmModule) {
      this.terminalService.error(
        'Angular: WASM module not loaded. Cannot send message.'
      );
      return;
    }
    if (!this.webSocket || this.webSocket.readyState !== WebSocket.OPEN) {
      this.terminalService.error(
        'Angular: WebSocket not connected. Cannot send message.'
      );
      return;
    }

    const Module = this.wasmModule;

    const pairsCount = pairs.length;
    const estimatedOutSize = SFIX_MSG_SIZE(pairsCount);
    const outPtr = Module._malloc(estimatedOutSize);
    if (!outPtr) {
      this.terminalService.log('Failed to allocate memory for message output.');
      return;
    }

    const pairsArrayPtr = Module._malloc(pairsCount * SFIX_PAIR_SIZE);
    if (!pairsArrayPtr && pairsCount > 0) {
      this.terminalService.log(
        'Failed to allocate memory for SFIX_Pair array.'
      );
      Module._free(outPtr);
      return;
    }

    const HEAPU32 = Module.HEAPU32;

    for (let i = 0; i < pairsCount; i++) {
      const pairPtr = pairsArrayPtr + i * SFIX_PAIR_SIZE;
      const pair = pairs[i];

      HEAPU32[pairPtr / 4] = pair.key;
      writeStringToCCharArray(
        Module,
        pair.value,
        pairPtr + 4,
        SFIX_MAX_VALUE_LEN
      );
    }

    const messageLength = Module._SFIX_compose(
      outPtr,
      type.charCodeAt(0),
      pairsArrayPtr,
      pairsCount
    );

    const composedMessage = Module.UTF8ToString(outPtr, messageLength);

    Module._free(outPtr);
    if (pairsArrayPtr) Module._free(pairsArrayPtr);

    this.terminalService.log(
      `MonitoringService: Sending composed message (Type: ${type}, Length: ${messageLength}): "${composedMessage}"`
    );
    this.webSocket.send(composedMessage);
    //#endregion
  }

  // --- Other SFIX library calls (exposed for AppComponent to trigger) ---

  sendAcknowledge(): void {
    //#region
    if (!this.wasmModule) {
      this.terminalService.log('WASM module not loaded.');
      return;
    }
    const Module = this.wasmModule;
    const outSize = SFIX_MSG_SIZE(0);
    const outPtr = Module._malloc(outSize);
    if (!outPtr) {
      this.terminalService.log('Failed to allocate memory.');
      return;
    }

    const msgLength = Module._SFIX_acknowledge(outPtr);
    const message = Module.UTF8ToString(outPtr, msgLength);
    Module._free(outPtr);
    this.terminalService.log(
      `MonitoringService: Sending Acknowledge message: "${message}"`
    );
    this.webSocket?.send(message);
    //#endregion
  }

  sendStrategy(name: string): void {
    //#region
    if (!this.wasmModule) {
      this.terminalService.log('WASM module not loaded.');
      return;
    }
    const Module = this.wasmModule;
    const outSize = SFIX_MSG_SIZE(1);
    const outPtr = Module._malloc(outSize);
    if (!outPtr) {
      this.terminalService.log('Failed to allocate memory.');
      return;
    }

    const namePtr = Module._malloc(SFIX_MAX_VALUE_LEN);
    if (!namePtr) {
      Module._free(outPtr);
      this.terminalService.log('Failed to allocate memory for name.');
      return;
    }
    writeStringToCCharArray(Module, name, namePtr, SFIX_MAX_VALUE_LEN);

    const msgLength = Module._SFIX_strategy(namePtr, outPtr);
    const message = Module.UTF8ToString(outPtr, msgLength);
    Module._free(outPtr);
    Module._free(namePtr);
    this.terminalService.log(
      `MonitoringService: Sending Strategy message: "${message}"`
    );
    this.webSocket?.send(message);
    //#endregion
  }
}
