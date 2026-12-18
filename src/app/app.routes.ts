import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { canActivateAuthRole } from './guard/auth.guard';

export const routes: Routes = [

  {
    path: '',
    component: HomeComponent
  },
  {
    path: 'about',
    loadComponent: () => import('./features/about/about').then(m => m.AboutComponent)
  },
  {
    path: 'acesso-negado',
    loadComponent: () => import('./pages/access-denied/access-denied.component').then(m => m.AccessDeniedComponent)
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard').then(m => m.Dashboard),
    canActivate : [canActivateAuthRole],
    data: {
        roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_TERAPIST", "ROLE_ADMIN"]
    }
  },
  {
    path: 'dashboard/terapeuta',
    loadComponent: () => import('./features/therapist-dashboard/therapist-dashboard').then(m => m.TherapistDashboard),
    canActivate: [canActivateAuthRole],
    data: {
      roles: ['ROLE_TERAPIST']
    }
  },
  {
    path: 'patient',
    loadComponent: () => import('./features/patient/patient').then(m => m.PatientComponent),
    canActivate : [canActivateAuthRole],
    data: {
        roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_TERAPIST", "ROLE_ADMIN"]
    }
  },
  {
    path: 'patient/new',
    loadComponent: () => import('./features/patient/pages/patient-stepper/patient-stepper').then(m => m.PatientStepperComponent),
    canActivate : [canActivateAuthRole],
    data: {
        roles: ["ROLE_ADMINASSISTANT",  "ROLE_RECEPTIONIST", "ROLE_ADMIN"]
    }
  },
  {
    path: 'patient/:patientId',
    loadComponent: () => import('./features/patient/pages/patient-stepper/patient-stepper').then(m => m.PatientStepperComponent),
    canActivate : [canActivateAuthRole],
    data: {
        roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_ADMIN"]
    }
  },
  {
    path: 'patient-view/:id',
    loadComponent: () => import('./features/patient/pages/patient-view/patient-view').then(m => m.PatientViewComponent),
    canActivate: [canActivateAuthRole],
    data: { 
      roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_TERAPIST", "ROLE_ADMIN", "ROLE_TERAPIST"] 
    }
  },
  {
    path: 'modality',
    loadComponent: () => import('./features/modality/modality').then(m => m.ModalityComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMIN"]
    }
  },
  {
    path: 'health-plans',
    loadComponent: () => import('./features/health-plans/health-plan').then(m => m.HealthPlansComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMIN"]
    }
  },
  {
    path: 'guides',
    loadComponent: () => import('./features/guide/guide').then(m => m.GuideComponent),
    canActivate: [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_ADMIN"]
    }
  },
  {
    path: 'financial',
    loadComponent: () => import('./features/financial/financial').then(m => m.FinancialComponent),
    canActivate: [canActivateAuthRole],
    data: {
      roles: ['ROLE_ADMINASSISTANT', 'ROLE_RECEPTIONIST', 'ROLE_ADMIN']
    }
  },
  {
    path: 'bank-accounts',
    loadComponent: () => import('./features/bank-accounts/bank-accounts').then(m => m.BankAccountsComponent),
    canActivate: [canActivateAuthRole],
    data: {
      roles: ['ROLE_ADMIN']
    }
  },
  {
    path: 'users',
    loadComponent: () => import('./features/users/users').then(m => m.UsersComponent),
    canActivate: [canActivateAuthRole],
    data: {
      roles: ['ROLE_ADMIN']
    }
  },
  {
    path: 'session',
    loadComponent: () => import('./features/session/session').then(m => m.SessionComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_TERAPIST", "ROLE_ADMIN"]
    }
  },
  {
    path: 'therapy',
    loadComponent: () => import('./features/therapy/therapy').then(m => m.TherapyComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMIN"]
    }
  },
  {
    path: 'therapist',
    loadComponent: () => import('./features/therapist/therapist').then(m => m.TherapistComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: [ "ROLE_ADMIN"]
    }
  },
  {
    path: 'service-package',
    loadComponent: () => import('./features/service-package/service-package').then(m => m.ServicePackageComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMINASSISTANT", "ROLE_ADMIN"]
    }
  },
  {
    path: 'calendar-schedule',
    loadComponent: () => import('./features/calendar-schedule/calendar-schedule').then(m => m.CalendarScheduleComponent),
    canActivate : [canActivateAuthRole],
    data: {
      roles: ["ROLE_ADMINASSISTANT", "ROLE_RECEPTIONIST", "ROLE_TERAPIST", "ROLE_ADMIN"]
    }
  },
  // Keep old routes for backward compatibility
  {
    path: 'paciente',
    redirectTo: '/patient'
  },
  {
    path: 'paciente/novo',
    redirectTo: '/patient/new'
  },
  {
    path: 'modalidade',
    redirectTo: '/modality'
  },
  {
    path: 'planosaude',
    redirectTo: '/health-plans'
  },
  {
    path: 'sessao',
    redirectTo: '/session'
  },
  {
    path: 'terapia',
    redirectTo: '/therapy'
  },
  {
    path: 'terapeuta',
    redirectTo: '/therapist'
  },
];
