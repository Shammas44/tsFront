import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  AfterViewInit,
  ChangeDetectorRef,
} from '@angular/core';
import { InputTextModule } from 'primeng/inputtext';
import { Subscription } from 'rxjs';
import { TerminalMessage, TerminalService } from '../../services/terminal.service';
import { MonitoringService } from '../../services/monitoring.service';
import { SFIX_Tag } from '../../utils/sfix.util';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { CommandService } from '../../services/command.service';

@Component({
  selector: 'app-terminal',
  standalone: true,
  imports: [
    ButtonModule,
    CommonModule,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
    FormsModule,
  ],
  templateUrl: './terminal.component.html',
  styleUrl: './terminal.component.scss',
})
export class TerminalComponent
  implements OnInit, AfterViewChecked, OnDestroy, AfterViewInit
{
  @ViewChild('terminalOutput')
  private terminalOutputRef!: ElementRef<HTMLDivElement>;
  private subscriptions: Subscription = new Subscription();
  private messagesSubscription: Subscription | undefined;
  private shouldScrollToBottom: boolean = true;
  command: string | undefined;
  // WebSocket controls
  isConnected: boolean = false;
  // SFIX Compose Example
  composeType: string = 'A';
  pairsCountCompose: number = 2;
  pair1Key: SFIX_Tag = SFIX_Tag.ID;
  pair1Value: string = 'User123';
  pair2Key: SFIX_Tag = SFIX_Tag.NAME;
  pair2Value: string = 'John Doe';
  // SFIX Strategy Example
  strategyName: string = 'TradingBotV1';
  // SFIX Error Example
  errorStatus: number = 404;
  errorDescription: string = 'Resource not found';
  // Expose SFIX_Tag enum to template
  SFIX_Tag = SFIX_Tag;
  messages: TerminalMessage[] = [];

  constructor(
    private _terminal: TerminalService,
    private _monitoring: MonitoringService,
    private _cdr: ChangeDetectorRef,
    private _gateway: ApiService,
    private _command: CommandService
  ) {}

  ngOnInit(): void {
    //#region
    // Subscribe to WebSocket connection status
    this.subscriptions.add(
      this._monitoring.isConnected$.subscribe((status) => {
        this.isConnected = status;
        this._terminal.log(
          `WebSocket Connection Status: ${
            status ? 'Connected' : 'Disconnected'
          }`
        );
      })
    );

    // this.subscriptions.add(
    //   this._monitoring.parsedMessages$.subscribe((messages) => {
    //   })
    // );
    //#endregion
  }

  ngAfterViewInit(): void {
    //#region
    this.messagesSubscription = this._terminal.messages$.subscribe(
      (updatedMessages) => {
        const element = this.terminalOutputRef.nativeElement;
        const atBottom =
          element.scrollHeight - element.clientHeight <= element.scrollTop + 1;

        this.messages = updatedMessages;

        if (atBottom || updatedMessages.length === 1) {
          this.shouldScrollToBottom = true;
        } else {
          this.shouldScrollToBottom = false;
        }
      }
    );
    this._cdr.detectChanges();
    //#endregion
  }

  ngAfterViewChecked(): void {
    //#region
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
    //#endregion
  }

  ngOnDestroy(): void {
    //#region
    this.subscriptions.unsubscribe();
    // Ensure WebSocket is closed when app component is destroyed
    this._monitoring.disconnectWebSocket();
    this.messagesSubscription?.unsubscribe();
    //#endregion
  }

  trackByIndex(index: number) {
    //#region
    return index;
    //#endregion
  }

  disconnectWs(): void {
    //#region
    this._monitoring.disconnectWebSocket();
    //#endregion
  }

  private scrollToBottom(): void {
    //#region
    try {
      this.terminalOutputRef.nativeElement.scrollTop =
        this.terminalOutputRef.nativeElement.scrollHeight;
    } catch (err) {
      console.error('Could not scroll to bottom:', err);
    }
    //#endregion
  }

  onEnter(e: KeyboardEvent) {
    //#region
    if (e.key == 'Enter' && this.command) {
      this._command.addCommand(this.command);
      this.command = ""
    }
    //#endregion
  }

  clearTerminal(): void {
    //#region
    this._terminal.clear();
    //#endregion
  }
}
