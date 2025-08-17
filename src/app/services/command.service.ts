import { Injectable } from '@angular/core';
import { Subject, Observable, of } from 'rxjs';
import { filter, switchMap, take, catchError } from 'rxjs/operators';
import { TerminalService } from './terminal.service';
import { ApiService } from './api.service'; // Assuming ApiService is in the same directory

// Define the Command interface to match what ApiService expects
// and what we use internally.
export interface Command {
  command: string;
  args: string[];
}

/**
 * Type definition for a middleware function.
 * A middleware takes the command and a 'next' function (representing the rest of the chain).
 * It returns an Observable<boolean>.
 * - Returning `of(true)` means the command should proceed to the next middleware or the API call.
 * - Returning `of(false)` means the command execution should be cancelled.
 */
type MiddlewareFn = (
  command: Command,
  next: () => Observable<boolean>
) => Observable<boolean>;

@Injectable({
  providedIn: 'root',
})
export class CommandService {
  public commands = new Subject<Command>();
  private lastCommand?: Command; // Still needed for the specific middleware example

  // Map to store middleware functions for each command
  private middlewareMap: Map<string, MiddlewareFn[]> = new Map();

  constructor(
    private _terminal: TerminalService,
    private _gateway: ApiService // ApiService should have a command$(command: Command) method
  ) {}

  /**
   * Registers a middleware function for a specific command.
   * Middleware functions will be executed in the order they are registered.
   * @param commandName The name of the command (e.g., 'pause', 'restart').
   * @param middleware The middleware function to register.
   */
  registerMiddleware(commandName: string, middleware: MiddlewareFn): void {
    if (!this.middlewareMap.has(commandName)) {
      this.middlewareMap.set(commandName, []);
    }
    this.middlewareMap.get(commandName)!.push(middleware);
  }

  /**
   * Parses a raw command string into a Command object.
   * @param commandString The full command string from the user.
   * @returns A Command object or null if the string is malformed.
   */
  private parseCommandString(commandString: string): Command | null {
    const prompt = commandString.split(' ');
    const commandName = prompt[0];
    const args = prompt.length > 1 ? prompt.slice(1) : [];

    if (!commandName) {
      this._terminal.error('Command cannot be empty.');
      return null;
    }
    return { command: commandName, args };
  }

  /**
   * Executes the chain of middleware for a given command.
   * @param command The Command object to execute.
   * @returns An Observable<boolean> that emits true if the command should proceed to the API call,
   * or false if it was cancelled by a middleware.
   */
  private executeMiddlewareChain(command: Command): Observable<boolean> {
    const middlewareFns = this.middlewareMap.get(command.command) || [];

    // The 'final step' in the middleware chain.
    // If all middleware pass the command, this indicates that the API call should proceed.
    const finalStep: () => Observable<boolean> = () => of(true);

    // Build the chain by wrapping the 'next' function with each middleware,
    // starting from the last registered middleware and working backwards.
    let currentChainFn = finalStep;
    for (let i = middlewareFns.length - 1; i >= 0; i--) {
      const middleware = middlewareFns[i];
      const nextFn = currentChainFn; // Capture the current state of the chain for the next middleware
      currentChainFn = () => middleware(command, nextFn);
    }

    // Execute the constructed middleware chain
    return currentChainFn();
  }

  /**
   * Adds a new command to be processed.
   * This method now orchestrates the middleware execution and the API call.
   * @param commandString The raw command string entered by the user.
   */
  addCommand(commandString: string): void {
    const output = this.parseCommandString(commandString);
    if (!output) {
      return; // Stop if parsing failed
    }

    this._terminal.log(`User: ${commandString}`);

    // Execute the middleware chain.
    // If the chain emits 'true', proceed with the API call.
    // If it emits 'false' (due to a middleware cancelling), the stream completes
    // and the API call is not made.
    this.executeMiddlewareChain(output)
      .pipe(
        filter((shouldProceed) => shouldProceed), // Only continue if middleware allows
        // If allowed, switch to the API call observable
        switchMap(() =>
          this._gateway.command$(output).pipe(
            // Catch errors from the API call and log them
            catchError((error) => {
              this._terminal.error(`gateway: ${error.error.detail}`);
              return of(null); // Emit null to complete the stream without further processing in next()
            })
          )
        ),
        filter((response) => response !== null), // Filter out the null from catchError
        take(1) // Ensure the subscription completes after the first emission
      )
      .subscribe({
        next: () => {
          // Only update lastCommand and emit if the API call was successful
          this.lastCommand = output;
          this.commands.next(output);
        },
        // Error handling for the overall chain (e.g., if switchMap itself throws, though less likely)
        error: (err) => {
          console.error(
            'An unexpected error occurred in command execution:',
            err
          );
          this._terminal.error(
            'An unexpected error occurred during command processing.'
          );
        },
      });
  }
}
