import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const leaveStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
const leaveSessions = ['FIRST_HALF', 'SECOND_HALF'] as const;

function trim(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function parseBoolean(value: unknown): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export class LeaveTypeListQueryDto {
  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  includeInactive = false;
}

export class CreateLeaveTypeDto {
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,20}$/)
  code!: string;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(365)
  annualAllocationDays!: number;

  @IsBoolean()
  isPaid!: boolean;

  @IsBoolean()
  allowHalfDay!: boolean;

  @IsBoolean()
  allowCarryForward!: boolean;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(365)
  maxCarryForwardDays!: number;

  @Transform(({ value }) => trim(value))
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color!: string;
}

export class UpdateLeaveTypeDto {
  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,20}$/)
  code?: string;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(365)
  annualAllocationDays?: number;

  @IsOptional()
  @IsBoolean()
  isPaid?: boolean;

  @IsOptional()
  @IsBoolean()
  allowHalfDay?: boolean;

  @IsOptional()
  @IsBoolean()
  allowCarryForward?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(365)
  maxCarryForwardDays?: number;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;
}

export class UpdateLeaveTypeStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class LeaveRequestListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  leaveTypeId?: string;

  @IsOptional()
  @IsIn(leaveStatuses)
  status?: (typeof leaveStatuses)[number];

  @IsOptional()
  @IsDateString({ strict: true })
  fromDate?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  toDate?: string;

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
  @IsIn(['requestedAt', 'startDate', 'employeeName', 'status'])
  sortBy: 'requestedAt' | 'startDate' | 'employeeName' | 'status' = 'requestedAt';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'desc';
}

export class CreateLeaveRequestDto {
  @IsUUID()
  employeeId!: string;

  @IsUUID()
  leaveTypeId!: string;

  @IsDateString({ strict: true })
  startDate!: string;

  @IsDateString({ strict: true })
  endDate!: string;

  @IsOptional()
  @IsBoolean()
  isHalfDay = false;

  @IsOptional()
  @IsIn(leaveSessions)
  halfDaySession?: (typeof leaveSessions)[number] | null;

  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;
}

export class ApproveLeaveDto {
  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;
}

export class RejectLeaveDto {
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;
}

export class CancelLeaveDto {
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  reason!: string;
}

export class LeaveBalanceInitializeDto {
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year!: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  employeeIds?: string[];
}

export class LeaveBalanceAdjustDto {
  @IsUUID()
  employeeId!: string;

  @IsUUID()
  leaveTypeId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year!: number;

  @IsIn(['allocatedDays', 'carriedForwardDays', 'usedDays'])
  field!: 'allocatedDays' | 'carriedForwardDays' | 'usedDays';

  @IsIn(['ADD', 'SUBTRACT'])
  direction!: 'ADD' | 'SUBTRACT';

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(365)
  days!: number;

  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason!: string;
}

export class LeaveBalanceListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  leaveTypeId?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 25;
}

export class LeaveYearQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year?: number;
}

export class LeaveCalendarQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year?: number;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsOptional()
  @IsUUID()
  leaveTypeId?: string;
}

export class LeaveAttendanceResolutionDto {
  @IsIn(['KEEP_EXISTING', 'LINK_AS_LEAVE'])
  resolution!: 'KEEP_EXISTING' | 'LINK_AS_LEAVE';

  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason!: string;
}
