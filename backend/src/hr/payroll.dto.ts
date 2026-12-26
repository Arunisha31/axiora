import { Transform, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

const trim = (value: unknown) => typeof value === 'string' ? value.trim() : value;

export class CreateSalaryComponentDto {
  @Transform(({ value }) => trim(value)) @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value) @IsString() @MaxLength(30) code!: string;
  @Transform(({ value }) => trim(value)) @IsString() @MinLength(2) @MaxLength(80) category!: string;
  @IsIn(['EARNING', 'DEDUCTION']) kind!: 'EARNING' | 'DEDUCTION';
  @IsIn(['FIXED', 'PERCENTAGE', 'HOURLY']) calculationType!: 'FIXED' | 'PERCENTAGE' | 'HOURLY';
  @IsIn(['NONE', 'GROSS', 'BASIC', 'COMPONENT', 'OVERTIME', 'WORKED_DAYS']) calculationBase!: 'NONE' | 'GROSS' | 'BASIC' | 'COMPONENT' | 'OVERTIME' | 'WORKED_DAYS';
  @IsOptional() @IsUUID() baseComponentId?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) fixedAmount!: number;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) @Max(100) percentage!: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) minimumAmount?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) maximumAmount?: number;
  @IsIn(['RECURRING', 'ONE_TIME']) frequency!: 'RECURRING' | 'ONE_TIME';
  @IsBoolean() isTaxable!: boolean;
  @IsDateString({ strict: true }) effectiveFrom!: string;
}

export class UpdateSalaryComponentDto extends CreateSalaryComponentDto {
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateSalaryStructureDto {
  @Transform(({ value }) => trim(value)) @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MaxLength(1000) description?: string;
  @IsIn(['MONTHLY', 'ANNUAL']) salaryBasis!: 'MONTHLY' | 'ANNUAL';
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) annualAmount!: number;
  @IsDateString({ strict: true }) effectiveFrom!: string;
  @IsArray() components!: Array<{ componentId: string; fixedAmount?: number; percentage?: number }>;
}

export class CreateSalaryAssignmentDto {
  @IsUUID() employeeId!: string;
  @IsUUID() departmentId!: string;
  @IsUUID() structureId!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) monthlyGross!: number;
  @IsDateString({ strict: true }) effectiveFrom!: string;
  @IsOptional() @IsDateString({ strict: true }) effectiveTo?: string;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MaxLength(1000) remarks?: string;
  @Transform(({ value }) => trim(value)) @IsString() @MinLength(3) @MaxLength(1000) changeReason!: string;
  @IsOptional() @IsArray() overrides?: Array<{ componentId: string; fixedAmount?: number; percentage?: number; remarks?: string }>;
}

export class BulkSalaryAssignmentDto extends CreateSalaryAssignmentDto {
  @IsArray() employeeIds!: string[];
}

export class CreatePayrollRunDto {
  @Type(() => Number) @IsInt() @Min(2000) @Max(2200) year!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(12) month!: number;
  @IsOptional() @IsUUID() departmentId?: string;
  @IsOptional() @IsArray() employeeIds?: string[];
}

export class RecordAdjustmentDto {
  @IsIn(['EARNING', 'DEDUCTION', 'REVERSAL']) kind!: 'EARNING' | 'DEDUCTION' | 'REVERSAL';
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) amount!: number;
  @Transform(({ value }) => trim(value)) @IsString() @MinLength(3) @MaxLength(1000) reason!: string;
}

export class RecordPaymentDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) amount!: number;
  @IsDateString({ strict: true }) paymentDate!: string;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MaxLength(100) paymentMode?: string;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MaxLength(100) reference?: string;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MaxLength(1000) remarks?: string;
}

export class UpdatePayrollSettingsDto {
  @IsOptional() @IsIn(['INR']) currency?: 'INR';
  @IsOptional() @IsIn(['CALENDAR_DAYS', 'SCHEDULED_WORKING_DAYS']) prorationMethod?: 'CALENDAR_DAYS' | 'SCHEDULED_WORKING_DAYS';
  @IsOptional() @IsString() @MaxLength(100) timezone?: string;
  @IsOptional() overtimePolicy?: object;
  @IsOptional() nightShiftPolicy?: object;
  @IsOptional() unpaidLeavePolicy?: object;
  @IsOptional() absencePolicy?: object;
  @IsOptional() halfDayPolicy?: object;
  @IsOptional() roundingPolicy?: object;
  @IsOptional() statutoryPolicy?: object;
  @IsDateString({ strict: true }) effectiveFrom!: string;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MinLength(3) @MaxLength(1000) reason?: string;
}
