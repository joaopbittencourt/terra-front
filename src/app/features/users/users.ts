import { AfterViewInit, Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { Subscription } from 'rxjs';
import { NotificationService } from '../../services/notification/notification';
import { User } from '../../shared/data/user.model';
import { UserService, UserPayload } from '../../shared/services/user.service';
import { UserFormDialogComponent } from './user-form-dialog';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSortModule,
    MatTableModule
  ],
  templateUrl: './users.html',
  styleUrl: './users.css'
})
export class UsersComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  private readonly dialog = inject(MatDialog);
  private readonly userService = inject(UserService);
  private readonly notification = inject(NotificationService);
  private readonly subscriptions = new Subscription();

  readonly displayedColumns = ['name', 'email', 'keycloakId', 'status', 'preferredTheme', 'actions'];
  readonly dataSource = new MatTableDataSource<User>([]);
  loading = false;

  ngOnInit(): void {
    this.userService.loadAllUsers();
    this.subscriptions.add(this.userService.getAll().subscribe(users => {
      this.dataSource.data = users;
    }));
    this.subscriptions.add(this.userService.loading$.subscribe(loading => {
      this.loading = loading;
    }));
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  applyFilter(event: Event): void {
    this.dataSource.filter = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.dataSource.paginator?.firstPage();
  }

  openForm(user: User | null = null): void {
    this.dialog.open<UserFormDialogComponent, { user: User | null }, UserPayload>(
      UserFormDialogComponent,
      {
        width: '520px',
        maxWidth: '95vw',
        data: { user }
      }
    ).afterClosed().subscribe(payload => {
      if (!payload) return;

      const request = user?.id
        ? this.userService.update(user.id, payload)
        : this.userService.create(payload);

      request.subscribe({
        next: () => this.notification.showSuccess(
          user ? 'Usuário atualizado com sucesso.' : 'Usuário cadastrado com sucesso.'
        ),
        error: error => console.error('Error saving user:', error)
      });
    });
  }
}
