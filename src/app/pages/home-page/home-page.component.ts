import { Component } from '@angular/core';
import { ToolbarComponent } from '../../components/toolbar/toolbar.component';
import { Subject } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TerminalComponent } from '../../components/terminal/terminal.component';
import { ChartComponent } from '../../components/chart/chart.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    ToolbarComponent,
    TagModule,
    ToastModule,
    TerminalComponent,
    ChartComponent
  ],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent {
  loading: boolean = false;
  _refresh = '-';
  admin: boolean = false;
  userView: boolean = false;
  username = 'unknown';
  version: string = environment.version;

  private _destroy$ = new Subject<void>(); // Subject to signal component destruction

  set refresh(time: string) {
    //#region
    this._refresh = time;
    //#endregion
  }

  get refresh() {
    //#region
    return `Dernier rafraîchissement: ${this._refresh}`;
    //#endregion
  }

  responsiveLayout: 'stack' | 'scroll' = 'stack';

  constructor(
    // private _api: GatewayService,
    private _router: Router,
  ) {}


  ngOnDestroy() {
    //#region
    this._destroy$.next(); // Notify all observables to complete
    this._destroy$.complete(); // Complete the destroy subject
    //#endregion
  }

  dateOnlyToDate(date: { date: number; year: number; month: number }) {
    return new Date(date.year, date.month, date.date);
  }

  toggleView() {
    //#region
    if (this.admin) {
      this.userView = true;
      this.admin = false;
    } else if (this.userView) {
      this.admin = true;
      this.userView = false;
    }
    //#endregion
  }
}
