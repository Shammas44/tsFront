import { Injectable } from '@angular/core';
import { BehaviorSubject, from, Observable } from 'rxjs';
import { filter, map, take } from 'rxjs/operators';
// No longer directly injects TerminalService here for C print/printErr

// Declare the factory function from your Emscripten-generated JS.
import createMyLibraryModule from '../../../public/wasm/sfix.js';
import { TerminalService } from './terminal.service.js';

// Define a type for your Emscripten Module object
// This interface is crucial for TypeScript to understand the Wasm module's API.
export interface MyWasmModule extends EmscriptenModule {
  _add(a: number, b: number): number;
  _subtract(a: number, b: number): number;
  _reverse_string(strPtr: number): void;
  _generate_dummy_uuid(bufferPtr: number, bufferLen: number): void;

  _SFIX_estimateMessageSize(pairsLength: number): number;
  _SFIX_compose(outPtr: number, typeChar: number, pairsPtr: number, pairsLength: number): number;
  _SFIX_listLength(messagePtr: number): number;
  _SFIX_parse(messagePtr: number, outPtr: number): number;
  _SFIX_print(messagePtr: number, showLabels: boolean): void;
  _SFIX_acknowledge(outPtr: number): number;
  _SFIX_unknown(outPtr: number): number;
  _SFIX_strategy(namePtr: number, outPtr: number): number;
  _SFIX_error(status: number, descriptionPtr: number, outPtr: number): number;

  _malloc(size: number): number;
  _free(ptr: number): void;
  stringToUTF8(jsString: string, bufferPtr: number, bufferMaxBytes: number): void;
  UTF8ToString(bufferPtr: number, maxLength?: number): string;
  HEAPU32: Uint32Array;
  HEAP8: Int8Array;
  HEAPU8: Uint8Array;
}

@Injectable({
  providedIn: 'root'
})
export class WasmLoaderService {
  private wasmModuleSubject = new BehaviorSubject<MyWasmModule | null>(null);
  public wasmModule$: Observable<MyWasmModule | null> = this.wasmModuleSubject.asObservable();

  constructor(private terminalService:TerminalService) {
    this.loadWasmModule();
  }

  private loadWasmModule(): void {
    // C's print/printErr will be redirected to console.log/error by default
    // or can be customized here if needed for general WASM output not specific to SFIX parsing.
    const moduleConfig: Partial<EmscriptenModule> = {
      // You could still redirect C's printf/fprintf here if you want *all* C output
      // to go to the terminal, even if MonitoringService also logs parsed data.
      // For this example, we'll let MonitoringService handle the structured logging.
      print: (text: string) => this.terminalService.log(`WASM C stdout: ${text}`),
      printErr: (text: string) => console.error('WASM C stderr:', text),
      locateFile: (path: string, prefix: string) => {
        if (path.endsWith('.wasm')) {
          return `wasm/${path}`;
        }
        return prefix + path;
      }
    };

    from(createMyLibraryModule(moduleConfig)).pipe(
      take(1)
    ).subscribe({
      next: (module: MyWasmModule) => {
        console.log('WebAssembly module loaded successfully by WasmLoaderService.');
        this.wasmModuleSubject.next(module);
      },
      error: (err) => {
        console.error('Error loading WebAssembly module:', err);
        this.wasmModuleSubject.error(err);
      }
    });
  }

  getWasmModule(): Observable<MyWasmModule> {
    return this.wasmModule$.pipe(
      filter(module => module !== null),
      map(module => module as MyWasmModule),
      take(1)
    );
  }
}
