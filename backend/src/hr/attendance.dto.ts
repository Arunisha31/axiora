import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsDefined,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export const attendanceStatuses = [
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'ON_LEAVE',
  'WEEK_OFF',
  'HOLIDAY',
] as const;
export type AttendanceStatusInput = (typeof attendanceStatuses)[number];
export type AttendanceDisplayStatus = AttendanceStatusInput | 'NOT_MARKED';

const sortFields = ['employeeCode', 'firstName', 'lastName', 'department', 'joiningDate'] as const;
export type AttendanceSortField = (typeof sortFields)[number];

export class AttendanceListQueryDto {
  @IsOptional()
  @IsDateString({ strict: true })
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsIn([...attendanceStatuses, 'NOT_MARKED'])
  status?: AttendanceDisplayStatus;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 10;

  @IsOptional()
  @IsIn(sortFields)
  sortBy: AttendanceSortField = 'employeeCode';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc';
}

export class AttendanceDateQueryDto {
  @IsOptional()
  @IsDateString({ strict: true })
  date?: string;
}

export class AttendanceMonthQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year!: number;
}

export class EmployeeAttendanceQueryDto extends AttendanceMonthQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class CreateAttendanceDto {
  @IsUUID()
  employeeId!: string;

  @IsDateString({ strict: true })
  attendanceDate!: string;

  @IsIn(attendanceStatuses)
  status!: AttendanceStatusInput;

  @IsOptional()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string | null;

  @IsOptional()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string | null;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;
}

export class UpdateAttendanceDto {
  @IsDateString({ strict: true })
  attendanceDate!: string;

  @IsIn(attendanceStatuses)
  status!: AttendanceStatusInput;

  @IsDefined()
  @ValidateIf((_object, value) => value !== null)
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkInTime!: string | null;

  @IsDefined()
  @ValidateIf((_object, value) => value !== null)
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime!: string | null;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class BulkAttendanceDto {
  @IsDateString({ strict: true })
  attendanceDate!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  employeeIds!: string[];

  @IsIn(attendanceStatuses)
  status!: AttendanceStatusInput;

  @IsOptional()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkInTime?: string | null;

  @IsOptional()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  checkOutTime?: string | null;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;
}

export class AttendanceActionDto {
  @IsUUID()
  employeeId!: string;
}
