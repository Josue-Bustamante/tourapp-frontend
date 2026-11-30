/** Usuario del sistema. El backend nunca devuelve ni recibe la contraseña por esta API. */
export interface UserData {
  idUser?: number;
  nameUser: string;
  enabled: boolean;
}
