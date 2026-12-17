import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { AuthenticationService } from '../../services/authentication.service';
import { NotificationService } from '../../services/notification/notification';
import { getApiUrl } from '../config/api.config';
import { ScheduleService } from './schedule.service';

describe('ScheduleService', () => {
  let http: jasmine.SpyObj<HttpClient>;
  let authentication: jasmine.SpyObj<AuthenticationService>;
  let service: ScheduleService;

  beforeEach(() => {
    http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    http.get.and.returnValue(of([]) as any);
    authentication = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', ['hasRoles']);
    authentication.hasRoles.and.returnValue(false);

    TestBed.configureTestingModule({
      providers: [
        ScheduleService,
        { provide: HttpClient, useValue: http },
        { provide: AuthenticationService, useValue: authentication },
        { provide: NotificationService, useValue: { showError: jasmine.createSpy('showError') } }
      ]
    });
  });

  it('should load therapist schedules for a therapist profile', () => {
    authentication.hasRoles.and.returnValue(true);
    service = TestBed.inject(ScheduleService);

    expect(http.get).toHaveBeenCalledOnceWith(getApiUrl('schedulesActiveByTerapist'));
  });

  it('should load regular active schedules for other profiles', () => {
    service = TestBed.inject(ScheduleService);

    expect(http.get).toHaveBeenCalledOnceWith(getApiUrl('schedulesActive'));
  });

  it('should use the profile-specific endpoint when refreshing', () => {
    service = TestBed.inject(ScheduleService);
    authentication.hasRoles.and.returnValue(true);
    service.refresh();

    expect(http.get.calls.allArgs().map(([url]) => url)).toEqual([
      getApiUrl('schedulesActive'),
      getApiUrl('schedulesActiveByTerapist')
    ]);
  });
});
