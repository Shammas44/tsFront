import { DomainId } from '../domain/Enum';
import { Components } from '../services/api';

export const sitesNames = new Map<
  DomainId|undefined,
  {
    name: string;
    dir: string;
  }
>([
  ['OR2', { name: 'Morges', dir: 'MOR' }],
  ['OR3', { name: 'Pomy', dir: 'POM' }],
  ['OR4', { name: 'Sion', dir: 'SIO' }],
  ['OR6', { name: 'Vernier', dir: 'VER' }],
  ['OR7', { name: 'Delémont', dir: 'DEL' }],
  ['OR8', { name: 'Vaulruz', dir: 'VAU' }],
  ['OR9', { name: 'Renens', dir: 'REN' }],
  ['O10', { name: 'La chaux-De-Fonds', dir: 'LCD' }],
  ['O11', { name: 'Aigle', dir: 'AIG' }],
]);

export const sitesArray = Array.from(sitesNames.entries()).map(
  ([id, { name, dir }]) => ({
    id,
    name,
    dir,
  }),
);

export function dateOnlyToDate(date: Components.Schemas.DateOnlyPort) {
  //#region
  return new Date(date.year, date.month, date.date, 12);
  //#endregion
}
