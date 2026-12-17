import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';

import { PatientComponent } from './patient';
import { AuthenticationService } from '../../services/authentication.service';
import { NotificationService } from '../../services/notification/notification';
import { PatientService } from '../../shared/services/patient.service';

describe('PatientComponent', () => {
  let component: PatientComponent;
  let fixture: ComponentFixture<PatientComponent>;
  let grantedRoles: string[];
  let authentication: jasmine.SpyObj<AuthenticationService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    grantedRoles = ['ROLE_TERAPIST'];
    authentication = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['hasRoles']);
    authentication.hasRoles.and.callFake(roles => roles.some(role => grantedRoles.includes(role)));
    patientService = jasmine.createSpyObj<PatientService>('PatientService', ['getAll', 'getAllByTerapist']);
    patientService.getAll.and.returnValue(of([]));
    patientService.getAllByTerapist.and.returnValue(of([]));
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [PatientComponent],
      providers: [
        { provide: AuthenticationService, useValue: authentication },
        { provide: PatientService, useValue: patientService },
        { provide: NotificationService, useValue: { showError: jasmine.createSpy('showError') } },
        { provide: Router, useValue: router }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PatientComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not allow a therapist to edit patients', () => {
    component.onEdit({ id: 'patient-1' } as any);

    expect(component.canManagePatients).toBeFalse();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should hide edit and delete actions from a therapist', () => {
    component.dataSource.data = [{ id: 'patient-1' } as any];
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[title="Editar"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[title="Excluir"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[title="Visualizar"]')).not.toBeNull();
  });

  it('should show active patients by default and allow changing the status filter', () => {
    component.dataSource.data = [
      { id: 'active-patient', firstName: 'Ana', status: true } as any,
      { id: 'inactive-patient', firstName: 'Bia', status: false } as any
    ];

    expect(component.dataSource.filteredData.map(patient => patient.id)).toEqual(['active-patient']);

    component.onStatusFilterChange('inactive');
    expect(component.dataSource.filteredData.map(patient => patient.id)).toEqual(['inactive-patient']);

    component.onStatusFilterChange('all');
    expect(component.dataSource.filteredData.map(patient => patient.id)).toEqual([
      'active-patient',
      'inactive-patient'
    ]);
  });

  it('should allow a receptionist to manage patients', () => {
    grantedRoles = ['ROLE_RECEPTIONIST'];
    const receptionistFixture = TestBed.createComponent(PatientComponent);

    expect(receptionistFixture.componentInstance.canManagePatients).toBeTrue();
  });
});
