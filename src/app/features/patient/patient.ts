import { AfterViewInit, Component, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';

import { Patient } from '../../shared/data/patient.interface';
import { PatientModel } from '../../shared/data/patient.model';
import { PatientService } from '../../shared/services/patient.service';
import { NotificationService } from '../../services/notification/notification';
import { AuthenticationService } from '../../services/authentication.service';

const PATIENT_MANAGEMENT_ROLES = ['ROLE_ADMIN', 'ROLE_RECEPTIONIST', 'ROLE_ADMINASSISTANT'];
type PatientStatusFilter = 'active' | 'inactive' | 'all';

@Component({
  selector: 'app-patient',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatIconModule,
    MatButtonModule,
    RouterLink
  ],
  templateUrl: './patient.html',
  styleUrl: './patient.css'
})
export class PatientComponent implements OnInit, AfterViewInit {
  private notification = inject(NotificationService);
  private auth = inject(AuthenticationService);
  readonly canManagePatients = this.auth.hasRoles(PATIENT_MANAGEMENT_ROLES);

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  displayedColumns: string[] = [
    'firstName',
    'lastName',
    'document',
    'phoneNumber',
    'email',
    'status',
    'actions'
  ];  
  // Placeholder data - this should come from a service
  dataSource = new MatTableDataSource<PatientModel>([]);
  statusFilter: PatientStatusFilter = 'active';
  private textFilter = '';

  constructor(private patientService:PatientService, private router: Router) {
    this.dataSource.filterPredicate = (patient, filter) => {
      const separatorIndex = filter.indexOf('\u0000');
      const status = filter.slice(0, separatorIndex);
      const searchText = filter.slice(separatorIndex + 1);
      const statusMatches = status === 'all'
        || (status === 'active' ? patient.status === true : patient.status === false);
      const patientText = [
        patient.firstName,
        patient.lastName,
        patient.document,
        patient.phoneNumber,
        patient.email
      ].filter((value): value is string => typeof value === 'string').join(' ').toLowerCase();

      return statusMatches && patientText.includes(searchText);
    };
    this.updateTableFilter();
  }

  ngOnInit(): void {
    if(this.auth.hasRoles(PATIENT_MANAGEMENT_ROLES)){
      this.patientService.getAll().subscribe({
      next: (patients: PatientModel[]) => { this.dataSource.data = patients; },
      error: (err) => { console.error('Error loading patients', err); this.notification.showError('Erro ao carregar pacientes: ' + (err?.message || err)); }
    });
    }else if(this.auth.hasRoles(['ROLE_TERAPIST'])){
      this.patientService.getAllByTerapist().subscribe({
      next: (patients: PatientModel[]) => { this.dataSource.data = patients; },
      error: (err) => { console.error('Error loading patients', err); this.notification.showError('Erro ao carregar pacientes: ' + (err?.message || err)); }
    });
    } else{
      this.notification.showError('Acesso negado');
    }
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  formatDate(date: string | Date | undefined): string {
    if (!date) return '';
    return new Date(date).toLocaleDateString();
  }

  onEdit(patient: Patient): void {
    if (!this.canManagePatients) return;
    // Navigate to edit page
    this.router.navigate(['/patient', patient.id]);
  }

  onDelete(patient: Patient): void {
    if (!this.canManagePatients) return;
    // Show confirmation dialog and delete
  }

  applyFilter(event: Event): void {
    this.textFilter = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.updateTableFilter();
  }

  onStatusFilterChange(status: PatientStatusFilter): void {
    this.statusFilter = status;
    this.updateTableFilter();
  }

  private updateTableFilter(): void {
    this.dataSource.filter = `${this.statusFilter}\u0000${this.textFilter}`;
  }
}
