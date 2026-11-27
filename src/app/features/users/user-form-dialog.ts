import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { User } from '../../shared/data/user.model';
import { UserPayload } from '../../shared/services/user.service';

interface UserFormDialogData {
  user: User | null;
}

@Component({
  selector: 'app-user-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule
  ],
  template: `
    <h2 mat-dialog-title>{{ isEditing ? 'Editar usuário' : 'Cadastrar usuário' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="user-form">
        <mat-form-field appearance="outline">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" maxlength="150">
          @if (form.controls.name.hasError('required') && form.controls.name.touched) {
            <mat-error>Informe o nome.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>E-mail</mat-label>
          <input matInput type="email" formControlName="email" maxlength="250">
          @if (form.controls.email.hasError('required') && form.controls.email.touched) {
            <mat-error>Informe o e-mail.</mat-error>
          } @else if (form.controls.email.hasError('email') && form.controls.email.touched) {
            <mat-error>Informe um e-mail válido.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>ID no Keycloak</mat-label>
          <input matInput formControlName="keycloakId">
          @if (form.controls.keycloakId.hasError('required') && form.controls.keycloakId.touched) {
            <mat-error>Informe o ID do usuário no Keycloak.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Tema preferido</mat-label>
          <input matInput formControlName="preferredTheme" maxlength="50">
        </mat-form-field>

        <mat-checkbox formControlName="status">Usuário ativo</mat-checkbox>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="cancel()">Cancelar</button>
        <button mat-raised-button color="primary" type="submit">
          {{ isEditing ? 'Salvar alterações' : 'Cadastrar' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [`
    .user-form {
      display: grid;
      gap: 8px;
      min-width: min(440px, calc(100vw - 80px));
      padding-top: 8px;
    }

    mat-form-field {
      width: 100%;
    }

    @media (max-width: 600px) {
      .user-form {
        min-width: 0;
      }
    }
  `]
})
export class UserFormDialogComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<UserFormDialogComponent, UserPayload>);
  private readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA);

  readonly isEditing = !!this.data.user;
  readonly form = this.formBuilder.group({
    name: [this.data.user?.name ?? '', [Validators.required, Validators.pattern(/\S/)]],
    email: [this.data.user?.email ?? '', [Validators.required, Validators.email]],
    keycloakId: [
      { value: this.data.user?.keycloakId ?? '', disabled: this.isEditing },
      Validators.required
    ],
    preferredTheme: [this.data.user?.preferredTheme ?? 'light', Validators.required],
    status: [this.data.user?.status ?? true]
  });

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.dialogRef.close({
      name: value.name!.trim(),
      email: value.email!.trim(),
      keycloakId: value.keycloakId!.trim(),
      preferredTheme: value.preferredTheme!.trim(),
      status: value.status!
    });
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
