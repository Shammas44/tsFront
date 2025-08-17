import { Component, Input } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-clipboard-button',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './clipboard-button.component.html',
  styleUrl: './clipboard-button.component.scss',
})
export class ClipboardButtonComponent {
  @Input() label: string = '';
  @Input() value: string = '';
  @Input() length?: number;

  constructor(private _message: MessageService) {}

  async toClipboard() {
    //#region
    try {
      await navigator.clipboard.writeText(this.value);
      this._message.add({
        severity: 'info',
        summary: 'Press papier',
        detail: `${this.value} copié`,
        life: 2000,
      });
    } catch (error) {
      console.error(error);
    }
    //#endregion
  }

  get text() {
    //#region
    return this.length ? this.label.slice(0, this.length) + '...' : this.label;
    //#endregion
  }
}
