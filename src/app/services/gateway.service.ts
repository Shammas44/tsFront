import { Injectable } from '@angular/core';
import { from } from 'rxjs';
import { ApiService } from './api.service';

type Role = 'admin' | 'user';

export type JwtPayload = {
  exp: number;
  iat: number;
  role: Role;
  user: string;
};

@Injectable({
  providedIn: 'root',
})
export class GatewayService {
  constructor(private _api: ApiService) {}





}
