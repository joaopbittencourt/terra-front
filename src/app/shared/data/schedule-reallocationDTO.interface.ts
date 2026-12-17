import { SessionIdEnum } from './session-id.enum';

export class ScheduleReallocationDTO {
    therapistId?: String ;
    therapyId?: String  ;
    scheduleId?: String ;
    sessionIdEnum?: SessionIdEnum | string;
}