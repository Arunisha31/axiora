import { Transform, Type } from 'class-transformer';
import { IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

const trim = (value: unknown) => typeof value === 'string' ? value.trim() : value;

export class ReportQueryDto {
  @IsOptional() @IsDateString({ strict: true }) startDate?: string;
  @IsOptional() @IsDateString({ strict: true }) endDate?: string;
  @IsOptional() @IsUUID() departmentId?: string;
  @IsOptional() @IsUUID() employeeId?: string;
  @IsOptional() @IsString() employmentStatus?: string;
  @IsOptional() @IsString() employmentType?: string;
  @IsOptional() @IsUUID() shiftId?: string;
  @IsOptional() @IsUUID() leaveTypeId?: string;
  @IsOptional() @IsString() payrollStatus?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number;
  @IsOptional() @Transform(({ value }) => trim(value)) @IsString() @MaxLength(40) sortBy?: string;
  @IsOptional() @IsIn(['asc', 'desc']) sortOrder?: 'asc' | 'desc';
}

export class CustomReportDto extends ReportQueryDto {
  @IsIn(['employee', 'department', 'attendance', 'leave', 'shift', 'payroll']) category!: 'employee' | 'department' | 'attendance' | 'leave' | 'shift' | 'payroll';
  @IsArray() fields!: string[];
  @IsOptional() @IsString() @MaxLength(40) groupBy?: string;
}

export class ReportExportDto extends CustomReportDto {
  @IsIn(['csv', 'xlsx', 'pdf']) format!: 'csv' | 'xlsx' | 'pdf';
  @Transform(({ value }) => trim(value)) @IsString() @MaxLength(100) title!: string;
}
