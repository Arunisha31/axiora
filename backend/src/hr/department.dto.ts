import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

const sortFields = ['code', 'name', 'createdAt', 'status'] as const;
export type DepartmentSortField = (typeof sortFields)[number];
export type DepartmentStatus = 'ACTIVE' | 'INACTIVE';

export class DepartmentListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: DepartmentStatus;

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

  @IsOptional()
  @IsIn(sortFields)
  sortBy?: DepartmentSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';
}

export class CreateDepartmentDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: DepartmentStatus;

  @IsOptional()
  @IsUUID()
  headEmployeeId?: string;
}

export class UpdateDepartmentDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  code?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsUUID()
  headEmployeeId?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: DepartmentStatus;
}

export class UpdateDepartmentStatusDto {
  @IsIn(['ACTIVE', 'INACTIVE'])
  status!: DepartmentStatus;
}
