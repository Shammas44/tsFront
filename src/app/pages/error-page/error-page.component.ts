import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastMessageOptions } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MessagesModule } from 'primeng/messages';
import { combineLatest, Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-error-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, MessagesModule],
  templateUrl: './error-page.component.html',
  styleUrl: './error-page.component.scss',
})
export class ErrorPageComponent implements OnInit {
  messages: ToastMessageOptions[] = [];
  error?: number;
  private _destroy$ = new Subject<void>();
  private previousUrl: string | null = null;

  get img() {
    switch (this.error) {
      case 404:
        return `img/404.svg`;
      default:
        return `img/403.svg`;
    }
  }

  onClick() {
    this._router.navigate(['/app']);
  }

  get text() {
    switch (this.error) {
      case 404:
        return 'La page demandée est introuveable.';
      case 401:
        return "Un problème d'authentification s'est produit";
      case 403:
        return "Vous n'avez pas les droits suffisant pour réaliser l'action souhaitée.";
      case 500:
        return "Une erreur côté serveur s'est produite.";
      default:
        return "la cause de l'erreur est indéfinie";
    }
  }

  constructor(
    private _router: Router,
    private _activateRoute: ActivatedRoute,
  ) {}

  ngOnInit() {
    combineLatest([this._activateRoute.queryParamMap])
      .pipe(takeUntil(this._destroy$))
      .subscribe(([queryParams]) => {
        const type = Number(queryParams.get('type') || '?');
        if (!Number.isNaN(type)) {
          this.error = type;
        }

        this.messages = [{ severity: 'info', detail: this.text } as any];
      });
  }

  ngOnDestroy() {
    //#region
    this._destroy$.next(); // Notify all observables to complete
    this._destroy$.complete(); // Complete the destroy subject
    //#endregion
  }
}
