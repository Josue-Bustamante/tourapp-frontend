import { Component, inject } from '@angular/core';
import { EntityCrudComponent } from '../../shared/entity-crud.component';
import { CrudColumn, CrudField } from '../../shared/crud-types';
import { UserDataService } from '../../services/user-data.service';

/**
 * Listado de solo lectura: la API de usuarios (/v1/userdata) no recibe contraseñas ni roles,
 * por lo que crear o editar usuarios desde la web no es posible sin cambiar el backend.
 */
@Component({
  selector: 'app-users-admin',
  imports: [EntityCrudComponent],
  template: `
    <app-entity-crud
      title="Usuarios"
      subtitle="Cuentas con acceso al sistema. Las reservas se registran a nombre del usuario con sesión."
      icon="manage_accounts"
      entityName="usuario"
      [columns]="columns"
      [fields]="fields"
      [service]="service"
      idKey="idUser"
      [searchKeys]="['nameUser']"
      searchPlaceholder="Buscar usuario..."
      emptyTitle="Todavía no hay usuarios"
      emptyText="Los usuarios se crean directamente en la base de datos."
      [readOnly]="true"
    ></app-entity-crud>
  `,
})
export class UsersAdminComponent {
  protected readonly service = inject(UserDataService);

  protected readonly columns: CrudColumn[] = [
    { key: 'idUser', label: 'ID' },
    { key: 'nameUser', label: 'Usuario' },
    { key: 'enabled', label: 'Estado', type: 'boolean' },
  ];

  protected readonly fields: CrudField[] = [];
}
