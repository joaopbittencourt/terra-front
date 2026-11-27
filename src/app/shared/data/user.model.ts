export class User {
    id!:number;
    keycloakId!:string; // O 'sub' que vem no JWT
    email!:string;
    name!:string;
    preferredTheme!:string;
    status!:boolean;
    lastModify!:Date;
}