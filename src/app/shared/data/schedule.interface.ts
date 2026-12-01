import { Contract } from './contract.interface';
import { Discipline } from './discipline.interface';
import { Team } from './team.interface';
import { SessionIdEnum } from './session-id.enum';
import { Session } from './session.interface';
import { Therapy } from './terapia.interface';
import { Therapist } from './terapeuta.interface';
import { ScheduleStatusEnum } from '../enum/scheduleStatusEnum';

export interface Schedule {
    id?: string;                    // UUID in TypeScript is represented as string
    date: Date | string;           // Date can be either Date object or ISO string
    contract: Contract;            // ManyToOne relationship
    sessionIdEnum: SessionIdEnum;  
    sessionList: Session[];        // List of sessions
    therapist: Therapist;                    // ManyToOne relationship (therapist)
    therapy: Therapy;        // ManyToOne relationship
    scheduleStatusEnum: ScheduleStatusEnum;
    createdAt?: Date | string;     // Optional creation date
    updatedAt?: Date | string;     // Optional update date
}
