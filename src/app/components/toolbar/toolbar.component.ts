import {
  Component,
  computed,
  OnChanges,
  OnDestroy,
  OnInit,
  signal,
  SimpleChanges,
} from '@angular/core';
import { ToolbarModule } from 'primeng/toolbar';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { combineLatest, Subject, takeUntil } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService, User } from '../../services/auth.service';
import { BreadcrumbModule } from 'primeng/breadcrumb';
import { RouterModule } from '@angular/router';
import { ChipModule } from 'primeng/chip';
import { MenubarModule } from 'primeng/menubar';

type MenuButton = {
  command?: () => void;
  icon?: string;
  label?: string;
  hide?: boolean;
  routerLink?: any;
  items?: MenuButton[];
  queryParams?: {
    [key: string]: any;
  };
};

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [
    ToolbarModule,
    TagModule,
    ButtonModule,
    CommonModule,
    BreadcrumbModule,
    RouterModule,
    ChipModule,
    MenubarModule,
  ],
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
})
export class ToolbarComponent implements OnInit, OnChanges, OnDestroy {
  user?: User;
  userView = false;
  username = 'inconnue';
  version = environment.version;
  buttons = signal([] as MenuButton[]);
  nav = computed(() => {
    const nav = this.buttons().find((p) => {
      return p.items != undefined;
    });
    return nav?.items as MenuButton[];
  });

  private _destroy$ = new Subject<void>(); // Subject to signal component destruction

  constructor(
    private readonly _auth: AuthService,
    private readonly _router: Router,
    private readonly _message: MessageService,
    private readonly _activateRoute: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    //#region
    combineLatest({
      params: this._activateRoute.paramMap,
      query: this._activateRoute.queryParamMap,
      user: this._auth.getUser$(),
      view: this._auth.userView$,
    })
      .pipe(takeUntil(this._destroy$))
      .subscribe((args) => {
        const index = args.params.get('decisionIndex') as string;
        const day = args.query.get('day') || '1';
        const workflowId = args.params.get('workflowId') as string;
        const nav: MenuButton[] = [];
        const buttons: MenuButton[] = [];
        nav.push({ label: 'Accueil', routerLink: ['/app'] });
        if (workflowId)
          nav.push({
            label: workflowId,
            routerLink: ['/app', workflowId],
          });
        if (index)
          nav.push({
            label: `Ligne ${index}`,
            routerLink: [`/app/${workflowId}/${index}`],
            queryParams: { day },
          });

        buttons.push({
          label: 'Navigation',
          items: nav,
        });

        this.user = args.user;
        this.updateUserState();
        this.userView = args.view;

        buttons.push({
          label: 'Documentation',
          icon: 'pi pi-book',
          command: () => {
            window.open('/docs', '_blank');
          },
        });
        buttons.push({
          hide: this.userView ? true : false,
          icon: 'pi pi-user',
          label: `Vue ${this.userView ? 'Super Aadmin' : 'Utilisateur'}`,
          command: () => this.toggleView(),
        });
        this.buttons.set(buttons);
      });
    //#endregion
  }

  ngOnChanges(changes: SimpleChanges): void {
    //#region
    if (changes['user']) {
      this.updateUserState();
    }
    //#endregion
  }

  toggleView(): void {
    //#region
    this._auth.switchUserView();
    //#endregion
  }

  logOut(): void {
    //#region
    this._auth.logOut();
    //#endregion
  }

  get adminType() {
    //#region
    switch (this.user?.role) {
      case 'superadmin':
        return '⭐';
      case 'admin':
        return '⚡️';
      default:
        return '';
    }
    //#endregion
  }

  ngOnDestroy(): void {
    //#region
    this._destroy$.next();
    this._destroy$.complete();
    //#endregion
  }

  private updateUserState(): void {
    //#region
    this.username = this.user?.user ?? 'inconnue';
    //#endregion
  }
}
