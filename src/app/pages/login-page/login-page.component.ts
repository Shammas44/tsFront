import {
  AfterViewInit,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { FormGroup, FormControl, ReactiveFormsModule } from '@angular/forms';
import { Validators } from '@angular/forms';
import { Password } from 'primeng/password';
import { MessageModule } from 'primeng/message';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { CommonModule } from '@angular/common';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';

type Message = {
  severity: 'error' | 'info' | 'warn' | 'success';
  value: string;
  closable?: boolean;
};

const httpStatusMessages = new Map<number, string>([
  [400, 'Mauvaise requête - La requête est invalide'],
  [401, 'Non autorisé - Authentification invalide'],
  [403, 'Interdit - Accès refusé'],
  [404, 'Non trouvé - Ressource introuvable'],
  [405, 'Méthode non autorisée - Méthode HTTP non permise'],
  [500, "Erreur interne du serveur - Une erreur s'est produite sur le serveur"],
  [502, 'Mauvaise passerelle - Réponse invalide d’un serveur intermédiaire'],
  [503, 'Service indisponible - Le service est temporairement indisponible'],
  [504, 'Temps d’attente dépassé - Le serveur n’a pas répondu à temps'],
]);

@Component({
  selector: 'app-login-page',
  imports: [
    ButtonModule,
    Password,
    ReactiveFormsModule,
    MessageModule,
    CommonModule,
    InputGroupAddonModule,
    InputGroupModule,
    InputTextModule,
  ],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.scss'],
})
export class LoginPageComponent implements AfterViewInit, OnDestroy, OnInit {
  form!: FormGroup<{
    id: FormControl<string | null>;
    password: FormControl<string | null>;
  }>;
  version: string = environment.version;

  private _message: Message | null = null;
  @ViewChild('passwordRef') passwordRef: Password | null = null;

  private _destroy$ = new Subject<void>(); // Subject to signal component destruction

  get id(): FormControl<string> {
    //#region
    return this.form.controls['id'] as FormControl<string>;
    //#endregion
  }

  get password(): FormControl<string> {
    //#region
    return this.form.controls['password'] as FormControl<string>;
    //#endregion
  }

  get message(): Message | null {
    //#region
    return this._message;
    //#endregion
  }

  set message(message: Message | null) {
    //#region
    this._message = !message ? null : message;
    //#endregion
  }

  formatErrorMsg(message: string) {
    //#region
    if (typeof message != 'string') message = 'Une erreur est survenue';
    this.message = { severity: 'error', value: message };
    //#endregion
  }

  formatWarnMsg(message: string) {
    //#region
    this.message = { severity: 'warn', value: message };
    //#endregion
  }

  formatSuccesMsg(message: string) {
    //#region
    this.message = {
      severity: 'success',
      value: message,
    };
    //#endregion
  }

  ngAfterViewInit() {
    //#region
    if (this.passwordRef) {
      this.passwordRef.input.nativeElement.autocomplete = 'new-password';
    }
    //#endregion
  }

  constructor(
    private _auth: AuthService,
    private _router: Router,
  ) {
    //#region
    this.form = new FormGroup({
      id: new FormControl('', {
        validators: [Validators.required],
      }),
      password: new FormControl('', {
        validators: [Validators.required],
      }),
    });
    //#endregion
  }

  async ngOnInit() {
    //#region
    this.formatErrorMsg('Serveur non disponible');
    this.formatWarnMsg('Veuillez patientez nous contactons le serveur');
    this._auth
      .ping$()
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: () => {
          this.formatSuccesMsg('Serveur connecté');
          setTimeout(() => {
            this.message = null;
          }, 2000);
        },
        error: (error) => {
          console.error(error);
          this.formatErrorMsg('Serveur non disponible');
        },
      });

    this._auth
      .isAuthenticated$()
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: (isAuthenticated) => {
          if (isAuthenticated) this._router.navigateByUrl('/app');
        },
      });
    //#endregion
  }

  onSubmit() {
    //#region
    const request = { username: this.id.value, password: this.password.value };
    this._auth
      .login$(request)
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: () => {
          this._router.navigateByUrl('/app');
        },
        error: (error) => {
          const msg =
            httpStatusMessages.get(error.status) ||
            'Une erreur inconue est survenue';
          this.formatErrorMsg(msg);
        },
      });
    //#endregion
  }

  ngOnDestroy() {
    //#region
    this._destroy$.next(); // Notify all observables to complete
    this._destroy$.complete(); // Complete the destroy subject
    //#endregion
  }
}
