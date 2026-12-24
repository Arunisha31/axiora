import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ShiftPeriod } from "@prisma/client";

function trim(value: unknown): unknown {
  return typeof value === "string" ? value.trim() : value;
}

function parseBoolean(value: unknown): unknown {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

export class CreateShiftDto {
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,20}$/)
  code!: string;

  @IsEnum(ShiftPeriod)
  period!: ShiftPeriod;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  startTime!: string;

  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  endTime!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  breakMinutes!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  expectedWorkingMinutes!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  lateGraceMinutes!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  earlyDepartureGraceMinutes!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  minimumHalfDayMinutes!: number;

  @IsBoolean()
  isOvernight!: boolean;

  @Transform(({ value }) => trim(value))
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color!: string;
}

export class UpdateShiftDto {
  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,20}$/)
  code?: string;

  @IsOptional()
  @IsEnum(ShiftPeriod)
  period?: ShiftPeriod;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  startTime?: string;

  @IsOptional()
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
  endTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  breakMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  expectedWorkingMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  lateGraceMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(720)
  earlyDepartureGraceMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  minimumHalfDayMinutes?: number;

  @IsOptional()
  @IsBoolean()
  isOvernight?: boolean;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;
}

export class ShiftListQueryDto {
  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  includeInactive = false;
}

export class ShiftDateRangeQueryDto {
  @IsDateString({ strict: true })
  fromDate!: string;

  @IsDateString({ strict: true })
  toDate!: string;

  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsOptional()
  @IsUUID()
  shiftId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  includeDraft = true;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 50;
}

class ShiftAssignmentFieldsDto {
  @IsUUID()
  shiftId!: string;

  @IsDateString({ strict: true })
  startDate!: string;

  @IsDateString({ strict: true })
  endDate!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workingDays!: number[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weeklyOffDays!: number[];

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;

  @IsOptional()
  @IsUUID()
  replacesAssignmentId?: string;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  changeReason?: string;
}

export class CreateShiftAssignmentDto extends ShiftAssignmentFieldsDto {
  @IsUUID()
  employeeId!: string;
}

export class BulkShiftAssignmentDto extends ShiftAssignmentFieldsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  employeeIds!: string[];
}

export class UpdateShiftStatusDto {
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  isActive!: boolean;
}

export class UpdateShiftAssignmentDto {
  @IsOptional()
  @IsUUID()
  shiftId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  startDate?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  endDate?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workingDays?: number[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weeklyOffDays?: number[];

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MaxLength(1000)
  remarks?: string | null;

  @IsOptional()
  @IsBoolean()
  cancel?: boolean;

  @IsOptional()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  changeReason?: string;
}

export class ShiftLeaveConflictResolutionDto {
  @IsUUID()
  employeeId!: string;

  @IsDateString({ strict: true })
  shiftDate!: string;

  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason!: string;
}

export class PublishShiftRosterDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  assignmentIds!: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => ShiftLeaveConflictResolutionDto)
  leaveConflictResolutions?: ShiftLeaveConflictResolutionDto[];
}

export class ShiftRotationPatternDto {
  @IsUUID()
  shiftId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  durationDays!: number;
}

export class CreateShiftRotationDto {
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsDateString({ strict: true })
  startDate!: string;

  @IsDateString({ strict: true })
  endDate!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  employeeIds!: string[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workingDays!: number[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weeklyOffDays!: number[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ShiftRotationPatternDto)
  patterns!: ShiftRotationPatternDto[];
}

export class ShiftRotationPreviewDto {
  @IsUUID()
  rotationId!: string;
}

export class EmployeeShiftHistoryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  year?: number;
}
